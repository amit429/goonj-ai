import "server-only";
import { createHash } from "node:crypto";
import { hashtagCountOf, hookTextOf, hookTypeOf, median } from "@/lib/insights/features";
import { ProviderError } from "@/lib/instagram/types";
import { measureCreator } from "@/lib/niche/rank";
import { type NicheScan, type NichePlan, type ScanReel } from "@/lib/research/types";
import { db } from "../db";
import { DbCacheStore } from "../instagram/cache";
import { shortlist } from "../instagram/hiker-niche";
import type { InstagramProvider } from "../instagram/provider";

/**
 * A niche scan (design doc § niche tools): search the niche's keyword and
 * hashtag for creators (2 requests), keep public accounts of a sensible size,
 * read each finalist's last 12 reels (1 request each). Creators, top reels,
 * hooks, formats, hashtags and audio are all computed from those same reels,
 * so one scan answers every niche question. About 14 requests, cached 24 h.
 */
const TTL_S = 24 * 3600;
const FINALISTS = 12;
const DEFAULT_RANGE = { min: 10_000, max: 2_000_000 };
const cache = new DbCacheStore(db);

const keyFor = (source: string, n: NichePlan) => `niche-scan:v1:${source}:${createHash("sha256").update(`${n.keyword}|${n.hashtag}|${n.minFollowers ?? ""}|${n.maxFollowers ?? ""}`).digest("hex").slice(0, 20)}`;

/** True when this scan is already stored and fresh, so running it costs nothing. */
export async function isScanCached(source: "sample" | "hiker", niche: NichePlan): Promise<boolean> {
  return !!(await cache.get<NicheScan>(keyFor(source, niche)).catch(() => null))?.fresh;
}

/** The stored scan, without the accounts to leave out (your own), exactly as the scan itself returns it. */
export async function readCachedScan(source: "sample" | "hiker", niche: NichePlan, exclude: Set<string> = new Set()): Promise<NicheScan | null> {
  const hit = await cache.get<NicheScan>(keyFor(source, niche)).catch(() => null);
  if (!hit?.fresh) return null;
  const s = hit.payload;
  return { ...s, creators: s.creators.filter((c) => !exclude.has(c.username)), reels: s.reels.filter((r) => !exclude.has(r.creator)) };
}

export async function scanNiche(args: { provider: InstagramProvider; niche: NichePlan; exclude: Set<string> }): Promise<{ scan: NicheScan; fromCache: boolean }> {
  const { provider, niche, exclude } = args;
  const key = keyFor(provider.source, niche);
  const cached = await cache.get<NicheScan>(key).catch(() => null);
  const strip = (s: NicheScan): NicheScan => ({ ...s, creators: s.creators.filter((c) => !exclude.has(c.username)), reels: s.reels.filter((r) => !exclude.has(r.creator)) });
  if (cached?.fresh) return { scan: strip(cached.payload), fromCache: true };

  const empty: NicheScan = { label: niche.label, creators: [], reels: [], scannedAt: new Date().toISOString(), source: provider.source };
  if (!provider.nicheCandidates) return { scan: empty, fromCache: false };

  const candidates = await provider.nicheCandidates({ keywords: [niche.keyword], hashtags: [niche.hashtag] }, { limit: 60 });
  const finalists = shortlist(candidates, { minFollowers: niche.minFollowers ?? DEFAULT_RANGE.min, maxFollowers: niche.maxFollowers ?? DEFAULT_RANGE.max, exclude: new Set(), limit: FINALISTS });

  const creators: NicheScan["creators"] = [];
  const reels: ScanReel[] = [];
  for (const c of finalists) {
    if (!c.igUserId || c.followers == null) continue;
    try {
      const read = await provider.listReels(c.igUserId, { limit: 12 });
      const creator = measureCreator({ username: c.username, fullName: c.fullName, igUserId: c.igUserId, followers: c.followers, profilePicUrl: c.profilePicUrl }, read, niche.label);
      if (!creator) continue;
      creators.push(creator);
      const base = median(read.filter((r) => r.views != null).map((r) => r.views as number)) ?? 0;
      for (const r of read) {
        if (r.type !== "reel" || r.views == null || base <= 0) continue;
        const hook = hookTextOf(r.caption);
        reels.push({
          shortcode: r.shortcode, creator: c.username, title: hook.slice(0, 120), views: r.views, likes: r.likes, comments: r.comments, durationS: r.durationS,
          takenAt: r.takenAt.toISOString(), hookType: hookTypeOf(hook), audio: r.audio, audioName: r.audioName,
          hashtags: (r.caption.match(/#[\p{L}\p{N}_]+/gu) ?? []).map((h) => h.toLowerCase()).slice(0, hashtagCountOf(r.caption) ? 10 : 0),
          breakout: Math.round((r.views / base) * 100) / 100, permalink: r.permalink,
        });
      }
    } catch (error) {
      // One creator failing shouldn't sink the scan, but a dead key or empty balance should stop it.
      if (error instanceof ProviderError && ["UNAUTHORIZED", "OUT_OF_BALANCE", "RATE_LIMITED"].includes(error.code)) {
        if (creators.length === 0) throw error;
        break;
      }
      console.warn(`[research] couldn't read @${c.username}:`, (error as Error).message);
    }
  }
  creators.sort((a, b) => b.medianViews - a.medianViews);
  const scan: NicheScan = { label: niche.label, creators, reels, scannedAt: new Date().toISOString(), source: provider.source };
  if (creators.length) await cache.set(key, provider.source, scan, TTL_S).catch(() => {});
  return { scan: strip(scan), fromCache: false };
}
