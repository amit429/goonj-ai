/**
 * HikerAPI: paid, unofficial REST API over public Instagram data.
 * https://api.hikerapi.com/docs — auth is one header, `x-access-key`.
 *
 * Safety rules from the design doc:
 * - server only; the key never reaches the browser
 * - cache first (profiles 24 h, reels 6 h); serve stale cache when the API fails
 * - 8 s timeout; on 429 wait and retry up to 3 times; on 402 stop and say so
 * - responses are parsed defensively: unknown fields fail soft
 */
import type { IgAccountHit, IgPost, IgProfile, MediaKind } from "@/lib/instagram/types";
import { ProviderError } from "@/lib/instagram/types";
import type { CacheStore } from "./cache";
import { cacheKey } from "./cache";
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

const looksLikeMedia = (o: Json) => typeof o.code === "string" && ("taken_at" in o || "taken_at_ts" in o) && "media_type" in o;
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
  const ts = num(m.taken_at_ts) ?? num(m.taken_at);
  if (ts != null) return new Date(ts < 1e12 ? ts * 1000 : ts);
  const iso = str(m.taken_at);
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
  const views = type === "reel" ? (num(m.play_count) ?? num(m.view_count) ?? num(m.ig_play_count)) : null;
  return {
    igMediaId: String(m.pk ?? m.id ?? shortcode),
    shortcode,
    type,
    takenAt: takenAtOf(m),
    caption,
    durationS: num(m.video_duration),
    ...audioOf(m),
    thumbnailUrl: thumbnailOf(m),
    permalink: `https://www.instagram.com/${type === "reel" ? "reel" : "p"}/${shortcode}/`,
    views,
    likes: num(m.like_count) ?? 0,
    comments: num(m.comment_count) ?? 0,
  };
}

function mapHit(u: Json): IgAccountHit {
  return {
    igUserId: str(String(u.pk ?? u.pk_id ?? u.id ?? "")) ,
    username: String(u.username).toLowerCase(),
    fullName: str(u.full_name),
    followers: num(u.follower_count),
    profilePicUrl: str(u.profile_pic_url),
    isVerified: u.is_verified === true,
    label: str(u.category_name) ?? str(u.social_context) ?? null,
  };
}

const newestFirst = (a: IgPost, b: IgPost) => b.takenAt.getTime() - a.takenAt.getTime();

// ─── Client ─────────────────────────────────────────────────────────────────

export class HikerProvider implements InstagramProvider {
  readonly source = "hiker" as const;

  constructor(
    private readonly apiKey: string,
    private readonly cache: CacheStore,
  ) {}

  /** GET with cache, timeout, retries and error mapping. */
  private async get<T>(path: string, params: Params, ttlS: number): Promise<T> {
    const key = cacheKey(`hiker${path}`, params);
    const cached = await this.cache.get<T>(key).catch(() => null);
    if (cached?.fresh) return cached.payload;

    try {
      const payload = await this.fetchWithRetry<T>(path, params);
      await this.cache.set(key, "hiker", payload, ttlS).catch(() => {});
      return payload;
    } catch (error) {
      // A stale answer beats no answer — except for "doesn't exist".
      if (cached && !(error instanceof ProviderError && error.code === "NOT_FOUND")) {
        return cached.payload;
      }
      throw error;
    }
  }

  private async fetchWithRetry<T>(path: string, params: Params, attempt = 0): Promise<T> {
    const url = new URL(path, BASE_URL);
    for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, String(v));

    let response: Response;
    try {
      response = await fetch(url, {
        headers: { "x-access-key": this.apiKey, accept: "application/json" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      });
    } catch (error) {
      const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
      throw new ProviderError(timedOut ? "TIMEOUT" : "UPSTREAM", `HikerAPI ${path}: ${(error as Error).message}`);
    }

    if (response.status === 429 && attempt < 3) {
      await sleep(2000);
      return this.fetchWithRetry(path, params, attempt + 1);
    }
    if (!response.ok) {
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
      throw new ProviderError(code, `HikerAPI ${path} → HTTP ${response.status}`);
    }

    const body = (await response.json()) as unknown;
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
      throw new ProviderError(code, `HikerAPI ${path}: ${message}`);
    }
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
    return collect(body, looksLikeUser).map(mapHit).slice(0, limit);
  }

  async searchAccounts(query: string, { limit }: { limit: number }): Promise<IgAccountHit[]> {
    const body = await this.get<unknown>("/v2/fbsearch/accounts", { query }, TTL.search);
    return collect(body, looksLikeUser).map(mapHit).slice(0, limit);
  }
}

function dedupe(posts: IgPost[]): IgPost[] {
  const seen = new Set<string>();
  return posts.filter((p) => (seen.has(p.shortcode) ? false : (seen.add(p.shortcode), true)));
}
