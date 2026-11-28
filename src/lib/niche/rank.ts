import { median } from "@/lib/insights/features";
import type { IgPost } from "@/lib/instagram/types";

/** The measure a "top creators" list is ranked by, always shown with the list. */
export const RANK_MEASURE = "Median views over their last 12 reels";

export type NicheCreator = {
  username: string;
  fullName: string | null;
  igUserId: string | null;
  followers: number;
  profilePicUrl: string | null;
  medianViews: number;
  /** (likes + comments) ÷ views across the reels read. */
  engagement: number | null;
  /** Reels with at least twice the creator's own median views. */
  breakouts: number;
  reelsRead: number;
  nicheId: string;
};

const MIN_REELS = 6;

/** Measures one creator from their recent reels; null when there isn't enough to judge. */
export function measureCreator(
  who: { username: string; fullName: string | null; igUserId: string | null; followers: number; profilePicUrl: string | null },
  reels: IgPost[],
  nicheId: string,
): NicheCreator | null {
  const withViews = reels.filter((r) => r.type === "reel" && r.views != null).slice(0, 12);
  if (withViews.length < MIN_REELS) return null;
  const views = withViews.map((r) => r.views as number);
  const med = median(views);
  if (!med || med <= 0) return null;
  const totalViews = views.reduce((a, b) => a + b, 0);
  const interactions = withViews.reduce((s, r) => s + r.likes + r.comments, 0);
  return {
    ...who,
    medianViews: Math.round(med),
    engagement: totalViews > 0 ? interactions / totalViews : null,
    breakouts: views.filter((v) => v >= med * 2).length,
    reelsRead: withViews.length,
    nicheId,
  };
}

/** Best first, by median views. */
export const rankCreators = (list: NicheCreator[]) => [...list].sort((a, b) => b.medianViews - a.medianViews);

/** How many of the 10 slots each chosen niche gets: main first, then the sides. */
export function allocate(nicheIds: string[], total = 10): { nicheId: string; limit: number }[] {
  const ids = nicheIds.slice(0, 3);
  if (ids.length === 0) return [];
  const shares = ids.length === 1 ? [total] : ids.length === 2 ? [6, 4] : [5, 3, 2];
  return ids.map((nicheId, i) => ({ nicheId, limit: shares[i] }));
}
