import "server-only";
import { NICHE_SEEDS } from "@/lib/onboarding/niche-seeds";
import { ProviderError } from "@/lib/instagram/types";
import { measureCreator, rankCreators, type NicheCreator } from "@/lib/niche/rank";
import { db } from "../db";
import { DbCacheStore } from "../instagram/cache";
import { shortlist } from "../instagram/hiker-niche";
import type { InstagramProvider } from "../instagram/provider";

/**
 * The real top creators of a niche (design doc § discover_creators):
 *  1. search the niche's keyword and hashtag for candidate creators (2 requests;
 *     results already include follower counts and each reel's views)
 *  2. keep public accounts of a sensible size, best-performing first
 *  3. read each finalist's last 12 reels (1 request each) and rank by MEDIAN views
 * About 14 requests, then cached for 7 days and shared by everyone in that niche.
 */
const CACHE_TTL_S = 7 * 24 * 3600;
const FINALISTS = 12;
const MIN_FOLLOWERS = 10_000;
const MAX_FOLLOWERS = 2_000_000;

const cache = new DbCacheStore(db);

export type NicheDiscovery = { nicheId: string; creators: NicheCreator[]; fromCache: boolean };

export async function discoverNicheCreators(args: {
  provider: InstagramProvider;
  nicheId: string;
  /** Usernames to leave out, e.g. the user's own account. */
  exclude: Set<string>;
}): Promise<NicheDiscovery> {
  const { provider, nicheId, exclude } = args;
  const seed = NICHE_SEEDS[nicheId];
  if (!seed || !provider.nicheCandidates) return { nicheId, creators: [], fromCache: false };

  const key = `niche-creators:v1:${provider.source}:${nicheId}`;
  const cached = await cache.get<NicheCreator[]>(key).catch(() => null);
  if (cached?.fresh) {
    return { nicheId, creators: cached.payload.filter((c) => !exclude.has(c.username)), fromCache: true };
  }

  const candidates = await provider.nicheCandidates(seed, { limit: 60 });
  const finalists = shortlist(candidates, { minFollowers: MIN_FOLLOWERS, maxFollowers: MAX_FOLLOWERS, exclude: new Set(), limit: FINALISTS });

  const measured: NicheCreator[] = [];
  for (const c of finalists) {
    if (!c.igUserId || c.followers == null) continue;
    try {
      const reels = await provider.listReels(c.igUserId, { limit: 12 });
      const creator = measureCreator(
        { username: c.username, fullName: c.fullName, igUserId: c.igUserId, followers: c.followers, profilePicUrl: c.profilePicUrl },
        reels,
        nicheId,
      );
      if (creator) measured.push(creator);
    } catch (error) {
      // One creator failing shouldn't sink the list, but a dead key or empty balance should stop it.
      if (error instanceof ProviderError && (error.code === "UNAUTHORIZED" || error.code === "OUT_OF_BALANCE" || error.code === "RATE_LIMITED")) {
        if (measured.length === 0) throw error;
        break;
      }
      console.warn(`[niche] couldn't read @${c.username}:`, (error as Error).message);
    }
  }

  const ranked = rankCreators(measured);
  if (ranked.length) await cache.set(key, provider.source, ranked, CACHE_TTL_S).catch(() => {});
  return { nicheId, creators: ranked.filter((c) => !exclude.has(c.username)), fromCache: false };
}
