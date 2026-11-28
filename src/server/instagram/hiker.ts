/**
 * HikerAPI: paid, unofficial REST API over public Instagram data.
 * https://api.hikerapi.com/docs — auth is one header, `x-access-key`.
 *
 * Safety rules from the design doc:
 * - server only; the key never reaches the browser
 * - cache first (profiles 24 h, reels 6 h); serve stale cache when the API fails
 * - 8 s timeout; on 429 wait and retry up to 3 times; on 402 stop and say so
 * - requests are spaced to the plan's rate (1/s on trial, read from /sys/balance)
 * - responses are parsed defensively: unknown fields fail soft
 */
import type { IgAccountHit, IgComment, IgMediaDetail, IgPost, IgProfile, MediaKind, NicheCandidate, NicheSeed } from "@/lib/instagram/types";
import type { CallRecord, CallRecorder } from "@/lib/calls";
import { mediaIdFromShortcode } from "@/lib/instagram/ids";
import { ProviderError } from "@/lib/instagram/types";
import type { CacheStore } from "./cache";
import { cacheKey } from "./cache";
import { candidatesFromFeed } from "./hiker-niche";
import type { InstagramProvider } from "./provider";

const BASE_URL = "https://api.hikerapi.com";
const TIMEOUT_MS = 8_000;
const TTL = { profile: 24 * 3600, media: 6 * 3600, suggestions: 24 * 3600, search: 12 * 3600 };

type Json = Record<string, unknown>;
type Params = Record<string, string | number | undefined>;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// ─── Defensive field readers ────────────────────────────────────────────────

const str = (v: unknown): string | null => (typeof v === "string" && v.length > 0 ? v : null);
const num = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return null;
};
const obj = (v: unknown): Json | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : null);

/**
 * Reads a field that Instagram's web (GraphQL) responses sometimes prefix,
 * e.g. `taken_at` arrives as `1ltaken_at` and `video_duration` as `1fvideo_duration`.
 */
function field(o: Json, name: string): unknown {
  if (name in o) return o[name];
  const prefixed = Object.keys(o).find((k) => k.endsWith(name) && /^\d[a-z]{1,2}$/.test(k.slice(0, -name.length)));
  return prefixed ? o[prefixed] : undefined;
}

/** Walks any JSON and collects the objects that look like `match`. */
function collect(node: unknown, match: (o: Json) => boolean, out: Json[] = [], depth = 0): Json[] {
  if (depth > 8 || node == null || typeof node !== "object") return out;
  if (Array.isArray(node)) {
    for (const item of node) collect(item, match, out, depth + 1);
    return out;
  }
  const o = node as Json;
  if (match(o)) {
    out.push(o);
    return out;
  }
  for (const value of Object.values(o)) collect(value, match, out, depth + 1);
  return out;
}

const looksLikeMedia = (o: Json) =>
  typeof o.code === "string" && "media_type" in o && (field(o, "taken_at") !== undefined || "taken_at_ts" in o);
const looksLikeUser = (o: Json) => typeof o.username === "string" && ("pk" in o || "id" in o || "pk_id" in o);

// ─── Mapping into Goonj types ───────────────────────────────────────────────

export function mapProfile(u: Json): IgProfile {
  const pk = str(String(u.pk ?? u.id ?? ""));
  const username = str(u.username);
  if (!pk || !username) throw new ProviderError("UPSTREAM", "Profile response missing id or username");
  return {
    igUserId: pk,
    username: username.toLowerCase(),
    fullName: str(u.full_name),
    biography: str(u.biography),
    profilePicUrl: str(u.profile_pic_url_hd) ?? str(u.profile_pic_url),
    followers: num(u.follower_count) ?? 0,
    following: num(u.following_count) ?? 0,
    mediaCount: num(u.media_count) ?? 0,
    isVerified: u.is_verified === true,
    isBusiness: u.is_business === true || num(u.account_type) === 2 || num(u.account_type) === 3,
    isPrivate: u.is_private === true,
    category: str(u.category_name) ?? str(u.category),
    city: str(u.city_name),
    externalUrl: str(u.external_url),
  };
}

function mediaKind(m: Json): MediaKind {
  const type = num(m.media_type);
  if (type === 8) return "carousel";
  if (type === 2 || m.product_type === "clips") return "reel";
  return "photo";
}

function takenAtOf(m: Json): Date {
  const raw = field(m, "taken_at");
  const ts = num(m.taken_at_ts) ?? num(raw);
  if (ts != null) return new Date(ts < 1e12 ? ts * 1000 : ts);
  const iso = str(raw);
  return iso ? new Date(iso) : new Date(0);
}

function thumbnailOf(m: Json): string | null {
  const direct = str(m.thumbnail_url) ?? str(m.display_url);
  if (direct) return direct;
  const versions = m.image_versions as unknown;
  if (Array.isArray(versions) && versions.length) return str(obj(versions[0])?.url);
  const candidates = obj(m.image_versions2)?.candidates;
  if (Array.isArray(candidates) && candidates.length) return str(obj(candidates[0])?.url);
  const resources = m.resources;
  if (Array.isArray(resources) && resources.length) return thumbnailOf(obj(resources[0]) ?? {});
  return null;
}

function audioOf(m: Json): Pick<IgPost, "audio" | "audioName"> {
  const clips = obj(m.clips_metadata);
  const music = obj(clips?.music_info);
  if (music) {
    const asset = obj(music.music_asset_info);
    return { audio: "licensed", audioName: str(asset?.title) ?? "Licensed audio" };
  }
  const original = obj(clips?.original_sound_info);
  if (original) return { audio: "original", audioName: str(original.original_audio_title) ?? "Original audio" };
  return { audio: null, audioName: null };
}

export function mapMedia(m: Json): IgPost {
  const type = mediaKind(m);
  const shortcode = String(m.code);
  const caption = str(m.caption_text) ?? str(obj(m.caption)?.text) ?? "";
  const views =
    type === "reel" ? (num(m.play_count) ?? num(m.ig_play_count) ?? num(m.view_count)) : null;
  return {
    igMediaId: String(m.pk ?? m.id ?? shortcode),
    shortcode,
    type,
    takenAt: takenAtOf(m),
    caption,
    durationS: num(field(m, "video_duration")),
    ...audioOf(m),
    thumbnailUrl: thumbnailOf(m),
    permalink: `https://www.instagram.com/${type === "reel" ? "reel" : "p"}/${shortcode}/`,
    views,
    likes: num(m.like_count) ?? 0,
    comments: num(m.comment_count) ?? 0,
    saves: num(m.save_count),
    shares: num(m.reshare_count),
  };
}

/** The link to a reel's video file, wherever Instagram put it. */
function videoUrlOf(m: Json): string | null {
  const direct = str(m.video_url);
  if (direct) return direct;
  const versions = Array.isArray(m.video_versions) ? (m.video_versions as unknown[]) : [];
  for (const v of versions) {
    const url = str(obj(v)?.url);
    if (url) return url;
  }
  return null;
}

/** A single-post answer (/v2/media/info/by/code): the post, its owner and the video link. */
export function mapMediaDetail(body: unknown): IgMediaDetail {
  const m = collect(body, looksLikeMedia)[0];
  if (!m) throw new ProviderError("NOT_FOUND", "No post in the response");
  const user = obj(m.user) ?? obj(m.owner);
  if (!user || !str(user.username)) throw new ProviderError("UPSTREAM", "The post had no owner");
  return {
    post: mapMedia(m),
    videoUrl: videoUrlOf(m),
    owner: {
      igUserId: String(user.pk ?? user.pk_id ?? user.id ?? ""),
      username: String(user.username).toLowerCase(),
      fullName: str(user.full_name),
      profilePicUrl: str(user.profile_pic_url),
      verified: user.is_verified === true,
    },
  };
}

/** Comments from any of Instagram's comment envelopes, plus the cursor for the next page. */
export function mapComments(body: unknown): { comments: IgComment[]; next: string | null } {
  const top = Array.isArray(body) ? (body[0] as unknown) : body;
  const found = collect(top, (o) => typeof o.text === "string" && obj(o.user) !== null && typeof obj(o.user)?.username === "string");
  const comments = found.map((c): IgComment => {
    const created = num(c.created_at_utc) ?? num(c.created_at);
    return {
      user: String(obj(c.user)!.username),
      text: String(c.text),
      likes: num(c.comment_like_count) ?? num(c.like_count) ?? 0,
      at: created ? new Date(created * 1000) : null,
    };
  });
  const root = obj(Array.isArray(body) ? body[0] : body);
  const wrapped = obj(root?.response);
  const next = str(root?.next_page_id) ?? str(wrapped?.next_page_id) ?? str(root?.next_min_id) ?? str(root?.next_max_id) ?? (Array.isArray(body) && typeof body[1] === "string" ? body[1] : null);
  return { comments, next };
}

export function mapHit(u: Json): IgAccountHit {
  const fullName = str(u.full_name);
  const context = str(u.category_name) ?? str(u.social_context);
  return {
    igUserId: str(String(u.pk ?? u.pk_id ?? u.id ?? "")),
    username: String(u.username).toLowerCase(),
    fullName,
    followers: num(u.follower_count),
    profilePicUrl: str(u.profile_pic_url),
    isVerified: u.is_verified === true,
    // Suggestions often repeat the name as "context"; only keep a real label.
    label: context && context !== fullName ? context : null,
  };
}

const isPublic = (u: Json) => u.is_private !== true;

const newestFirst = (a: IgPost, b: IgPost) => b.takenAt.getTime() - a.takenAt.getTime();

// ─── Client ─────────────────────────────────────────────────────────────────

export class HikerProvider implements InstagramProvider {
  readonly source = "hiker" as const;
  /** Gap between requests, from the plan's rate; trial is 1 request/second. */
  private intervalMs = 1100;
  private rateKnown = false;
  private queue: Promise<void> = Promise.resolve();
  private lastRequestAt = 0;

  constructor(
    private readonly apiKey: string,
    private readonly cache: CacheStore,
    /** Told about every call, so failures can be read later; never allowed to break a call. */
    private readonly onCall: CallRecorder = () => {},
  ) {}

  private async record(rec: Omit<CallRecord, "provider">) {
    try {
      await this.onCall({ provider: "hikerapi", ...rec });
    } catch {
      /* diagnostics must never break a request */
    }
  }

  /** Learns the plan's rate once from /sys/balance (free, not billed). */
  private async learnRate() {
    if (this.rateKnown) return;
    this.rateKnown = true;
    try {
      const res = await fetch(`${BASE_URL}/sys/balance`, {
        headers: { "x-access-key": this.apiKey },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const rate = num(obj(await res.json())?.rate);
      if (rate && rate > 0) this.intervalMs = Math.ceil(1000 / rate) + 100;
    } catch {
      // Keep the conservative trial spacing.
    }
  }

  /** Runs `task` after the previous request, spaced by the plan's rate. */
  private throttle<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(async () => {
      await this.learnRate();
      const wait = this.lastRequestAt + this.intervalMs - Date.now();
      if (wait > 0) await sleep(wait);
      this.lastRequestAt = Date.now();
    });
    this.queue = run.catch(() => {});
    return run.then(task);
  }

  /** GET with cache, timeout, retries and error mapping. */
  private async get<T>(path: string, params: Params, ttlS: number): Promise<T> {
    const key = cacheKey(`hiker${path}`, params);
    const cached = await this.cache.get<T>(key).catch(() => null);
    if (cached?.fresh) {
      await this.record({ name: path, params, outcome: "cache", ms: 0 });
      return cached.payload;
    }

    try {
      const payload = await this.throttle(() => this.fetchWithRetry<T>(path, params));
      await this.cache.set(key, "hiker", payload, ttlS).catch(() => {});
      return payload;
    } catch (error) {
      // A stale answer beats no answer — except for "doesn't exist".
      if (cached && !(error instanceof ProviderError && error.code === "NOT_FOUND")) {
        await this.record({ name: path, params, outcome: "cache", detail: "served a stale copy because the live call failed" });
        return cached.payload;
      }
      throw error;
    }
  }

  private async fetchWithRetry<T>(path: string, params: Params, attempt = 0): Promise<T> {
    const url = new URL(path, BASE_URL);
    for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, String(v));
    const started = Date.now();
    const base = { name: path, params, attempt } as const;

    let response: Response;
    try {
      response = await fetch(url, {
        headers: { "x-access-key": this.apiKey, accept: "application/json" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      });
    } catch (error) {
      const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
      const code = timedOut ? "TIMEOUT" : "UPSTREAM";
      await this.record({ ...base, outcome: "error", errorCode: code, ms: Date.now() - started, detail: (error as Error).message });
      throw new ProviderError(code, `HikerAPI ${path}: ${(error as Error).message}`, { endpoint: path, detail: (error as Error).message });
    }

    if (response.status === 429 && attempt < 3) {
      await this.record({ ...base, outcome: "error", status: 429, errorCode: "RATE_LIMITED", ms: Date.now() - started, detail: "rate limited; waiting 2s and trying again" });
      await sleep(2000);
      this.lastRequestAt = Date.now();
      return this.fetchWithRetry(path, params, attempt + 1);
    }
    if (!response.ok) {
      // What HikerAPI actually said is the most useful thing to keep.
      const said = (await response.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 300);
      const code =
        response.status === 401 || response.status === 403
          ? "UNAUTHORIZED"
          : response.status === 402
            ? "OUT_OF_BALANCE"
            : response.status === 404
              ? "NOT_FOUND"
              : response.status === 429
                ? "RATE_LIMITED"
                : "UPSTREAM";
      await this.record({ ...base, outcome: "error", status: response.status, errorCode: code, ms: Date.now() - started, detail: said });
      throw new ProviderError(code, `HikerAPI ${path} → HTTP ${response.status}`, { status: response.status, detail: said, endpoint: path });
    }

    const text = await response.text();
    const body = JSON.parse(text) as unknown;
    // HikerAPI reports some failures as 200 + { state: false, error }.
    const failure = obj(body);
    if (failure && failure.state === false) {
      const message = String(failure.error ?? "");
      const code = /unauthor|access_key/i.test(message)
        ? "UNAUTHORIZED"
        : /not found|doesn'?t exist/i.test(message)
          ? "NOT_FOUND"
          : /balance|payment/i.test(message)
            ? "OUT_OF_BALANCE"
            : "UPSTREAM";
      await this.record({ ...base, outcome: "error", status: response.status, errorCode: code, ms: Date.now() - started, bytes: text.length, detail: message });
      throw new ProviderError(code, `HikerAPI ${path}: ${message}`, { status: response.status, detail: message, endpoint: path });
    }
    await this.record({ ...base, outcome: "ok", status: response.status, ms: Date.now() - started, bytes: text.length });
    return body as T;
  }

  async getProfile(username: string): Promise<IgProfile> {
    const body = await this.get<Json>("/v1/user/by/username", { username }, TTL.profile);
    return mapProfile(body);
  }

  async listReels(igUserId: string, { limit }: { limit: number }): Promise<IgPost[]> {
    const posts: IgPost[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < 4 && posts.length < limit; page++) {
      const body = await this.get<unknown>(
        "/v1/user/clips/chunk",
        { user_id: igUserId, end_cursor: cursor },
        TTL.media,
      );
      const [items, next] = Array.isArray(body) ? body : [body, null];
      posts.push(...collect(items, looksLikeMedia).map(mapMedia));
      cursor = typeof next === "string" && next ? next : undefined;
      if (!cursor) break;
    }
    return dedupe(posts).sort(newestFirst).slice(0, limit);
  }

  async getMediaByCode(shortcode: string): Promise<IgMediaDetail> {
    const body = await this.get<unknown>("/v2/media/info/by/code", { code: shortcode }, TTL.media);
    return mapMediaDetail(body);
  }

  /** 15 comments per request, so 30 comments cost 2 requests. */
  async listComments(media: { shortcode: string; igMediaId: string }, { limit }: { limit: number }) {
    // The exact id comes from the post code: a `pk` read from JSON is rounded and 404s.
    const id = mediaIdFromShortcode(media.shortcode) ?? media.igMediaId;
    const out: IgComment[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < Math.ceil(limit / 15) && out.length < limit; page++) {
      const body = await this.get<unknown>("/v2/media/comments", { id, page_id: cursor }, TTL.media);
      const { comments, next } = mapComments(body);
      out.push(...comments);
      cursor = next ?? undefined;
      if (!cursor) break;
    }
    return { comments: out.slice(0, limit), total: out.length };
  }

  async listPosts(igUserId: string, { limit }: { limit: number }): Promise<IgPost[]> {
    const posts: IgPost[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < 3 && posts.length < limit; page++) {
      const body = await this.get<Json>(
        "/g2/user/medias",
        { user_id: igUserId, next_page_id: cursor },
        TTL.media,
      );
      posts.push(...collect(body?.response ?? body, looksLikeMedia).map(mapMedia));
      cursor = str(body?.next_page_id) ?? undefined;
      if (!cursor) break;
    }
    return dedupe(posts).sort(newestFirst).slice(0, limit);
  }

  async suggestedAccounts(igUserId: string, { limit }: { limit: number }): Promise<IgAccountHit[]> {
    const body = await this.get<unknown>("/v2/user/suggested/profiles", { user_id: igUserId }, TTL.suggestions);
    return collect(body, looksLikeUser).filter(isPublic).map(mapHit).slice(0, limit);
  }

  /**
   * Creators found for a niche: top accounts for its first keyword (/gql/topsearch)
   * plus the owners of the most relevant reels for its first hashtag (/g2/hashtag/medias).
   * Two requests, cached 12 h; either one failing still returns what the other found.
   */
  async nicheCandidates(seed: NicheSeed, { limit }: { limit: number }): Promise<NicheCandidate[]> {
    const merged = new Map<string, NicheCandidate>();
    let firstError: unknown = null;
    const sources: [string, Params][] = [
      ...seed.keywords.slice(0, 1).map((q): [string, Params] => ["/gql/topsearch", { query: q, flat: "true" }]),
      ...seed.hashtags.slice(0, 1).map((name): [string, Params] => ["/g2/hashtag/medias", { name }]),
    ];
    for (const [path, params] of sources) {
      try {
        for (const c of candidatesFromFeed(await this.get<unknown>(path, params, TTL.search))) {
          const prev = merged.get(c.username);
          merged.set(c.username, prev ? { ...prev, ...c, followers: c.followers ?? prev.followers, bestViews: Math.max(prev.bestViews ?? 0, c.bestViews ?? 0) || null } : c);
        }
      } catch (error) {
        firstError ??= error;
        // A bad key or empty balance won't get better on the next call.
        if (error instanceof ProviderError && (error.code === "UNAUTHORIZED" || error.code === "OUT_OF_BALANCE")) throw error;
      }
    }
    if (merged.size === 0 && firstError) throw firstError;
    return [...merged.values()].slice(0, limit);
  }

  async searchAccounts(query: string, { limit }: { limit: number }): Promise<IgAccountHit[]> {
    const body = await this.get<unknown>("/v2/fbsearch/accounts", { query }, TTL.search);
    return collect(body, looksLikeUser).filter(isPublic).map(mapHit).slice(0, limit);
  }
}

function dedupe(posts: IgPost[]): IgPost[] {
  const seen = new Set<string>();
  return posts.filter((p) => (seen.has(p.shortcode) ? false : (seen.add(p.shortcode), true)));
}
