import "server-only";
import { hookTextOf } from "@/lib/insights/features";
import { db } from "../db";

/** An account's best reels by views over the last `days` days. */
export async function topReelsByViews(accountId: string, { days, limit }: { days: number; limit: number }) {
  const since = new Date(Date.now() - days * 86400_000);
  const reels = await db.post.findMany({
    where: { accountId, type: "reel", takenAt: { gte: since }, views: { not: null } },
    orderBy: { views: "desc" },
    take: limit,
    select: { id: true, caption: true, hookText: true, views: true, thumbnailUrl: true, permalink: true },
  });
  return reels.map((r) => ({
    id: r.id,
    title: (r.hookText || hookTextOf(r.caption)).replace(/#\S+/g, "").trim(),
    views: r.views ?? 0,
    thumbnailUrl: r.thumbnailUrl,
    permalink: r.permalink,
  }));
}
