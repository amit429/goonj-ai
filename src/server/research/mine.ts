import "server-only";
import { median, type HookType } from "@/lib/insights/features";
import type { MineStats } from "@/lib/research/sections";
import { db } from "../db";

/** Your own reels, summarised for "against your page". Null when no account is connected. */
export async function loadMineStats(userId: string): Promise<(MineStats & { followers: number; source: "sample" | "hiker" }) | null> {
  const profile = await db.creatorProfile.findUnique({ where: { userId }, include: { ownAccount: true } });
  const account = profile?.ownAccount;
  if (!account) return null;
  const reels = await db.post.findMany({ where: { accountId: account.id, type: "reel", views: { not: null } }, orderBy: { takenAt: "desc" }, take: 24 });
  if (reels.length === 0) return { username: account.username, followers: account.followers, source: account.source, medianViews: null, medianLength: null, hookMix: [] };
  const by = new Map<string, number[]>();
  for (const r of reels) if (r.ratio != null) by.set(r.hookType, [...(by.get(r.hookType) ?? []), r.ratio]);
  return {
    username: account.username,
    followers: account.followers,
    source: account.source,
    medianViews: median(reels.map((r) => r.views as number)),
    medianLength: median(reels.map((r) => r.durationS).filter((v): v is number => v != null)),
    hookMix: [...by.entries()].map(([type, v]) => ({ type: type as HookType, reels: v.length, medianRatio: Math.round((median(v) ?? 0) * 100) / 100 })),
  };
}
