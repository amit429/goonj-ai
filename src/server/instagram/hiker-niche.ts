/**
 * Reads niche search results (HikerAPI /gql/topsearch and /g2/hashtag/medias)
 * into candidate creators. Pure functions: no network, tested on recorded
 * responses. Both endpoints return the owner's follower count and each reel's
 * play count in the results, so candidates can be filtered at no extra cost.
 */
import type { NicheCandidate } from "@/lib/instagram/types";

type Json = Record<string, unknown>;
const obj = (v: unknown): Json | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : null);
const str = (v: unknown): string | null => (typeof v === "string" && v.length > 0 ? v : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Collects the creators in a search page: listed accounts, and the owners of listed reels. */
export function candidatesFromFeed(body: unknown): NicheCandidate[] {
  const root = obj(body);
  const items = (Array.isArray(root?.items) ? root?.items : Array.isArray(obj(root?.response)?.items) ? obj(root?.response)?.items : []) as unknown[];
  const found = new Map<string, NicheCandidate>();

  const add = (user: Json, views: number | null) => {
    const username = str(user.username)?.toLowerCase();
    if (!username) return;
    const id = String(user.pk ?? user.pk_id ?? user.id ?? "");
    const existing = found.get(username);
    const followers = num(user.follower_count);
    found.set(username, {
      igUserId: existing?.igUserId ?? (id || null),
      username,
      fullName: existing?.fullName ?? str(user.full_name),
      followers: Math.max(existing?.followers ?? 0, followers ?? 0) || null,
      isPrivate: existing?.isPrivate || user.is_private === true,
      isVerified: existing?.isVerified || user.is_verified === true,
      profilePicUrl: existing?.profilePicUrl ?? str(user.profile_pic_url),
      bestViews: Math.max(existing?.bestViews ?? 0, views ?? 0) || null,
    });
  };

  for (const item of items) {
    const entry = obj(item);
    if (!entry) continue;
    const media = obj(entry.media) ?? entry;
    const owner = obj(media.user);
    if (owner) {
      const reel = media.product_type === "clips" || media.media_type === 2;
      add(owner, reel ? (num(media.play_count) ?? num(media.ig_play_count) ?? num(media.view_count)) : null);
    } else if (entry.__typename === "XDTUserDict" || (str(entry.username) && ("follower_count" in entry || "pk" in entry))) {
      add(entry, null);
    }
  }
  return [...found.values()];
}

/** Keeps public accounts in a follower range, best-performing first. */
export function shortlist(
  candidates: NicheCandidate[],
  opts: { minFollowers: number; maxFollowers: number; exclude: Set<string>; limit: number },
): NicheCandidate[] {
  return candidates
    .filter((c) => !c.isPrivate && !opts.exclude.has(c.username))
    .filter((c) => c.followers != null && c.followers >= opts.minFollowers && c.followers <= opts.maxFollowers)
    .sort((a, b) => (b.bestViews ?? 0) - (a.bestViews ?? 0))
    .slice(0, opts.limit);
}
