import "server-only";
import { bestWindow } from "@/lib/insights/profile-stats";
import {
  DEFAULT_RANGE,
  forYou,
  kpis,
  postingHeatmap,
  RANGES,
  viewsByDay,
  type HomePost,
  type Range,
} from "@/lib/insights/home-stats";
import { db } from "../db";

const POST_FIELDS = {
  id: true,
  type: true,
  takenAt: true,
  views: true,
  likes: true,
  comments: true,
  saves: true,
  ratio: true,
  caption: true,
  hookText: true,
  thumbnailUrl: true,
  permalink: true,
  weekday: true,
  postedHour: true,
} as const;

export function parseRange(value: unknown): Range {
  const n = Number(value);
  return (RANGES as readonly number[]).includes(n) ? (n as Range) : DEFAULT_RANGE;
}

/** Everything the Home dashboard shows, for the signed-in user's own page. */
export async function getHomeData(userId: string, range: Range) {
  const profile = await db.creatorProfile.findUnique({
    where: { userId },
    include: { ownAccount: true },
  });
  const account = profile?.ownAccount;
  if (!account) return null;

  const now = new Date();
  const since = new Date(now.getTime() - 200 * 86400_000);

  const [posts, snapshots, tracked] = await Promise.all([
    db.post.findMany({
      where: { accountId: account.id, takenAt: { gte: since } },
      orderBy: { takenAt: "desc" },
      select: POST_FIELDS,
    }),
    db.followerSnapshot.findMany({
      where: { accountId: account.id },
      orderBy: { capturedOn: "desc" },
      take: 120,
    }),
    db.competitor.findMany({
      where: { userId },
      select: {
        account: {
          select: {
            username: true,
            posts: { where: { takenAt: { gte: new Date(now.getTime() - 90 * 86400_000) } }, select: POST_FIELDS },
          },
        },
      },
    }),
  ]);

  const ownPosts: HomePost[] = posts;
  // Timing patterns need a few weeks of posts: use the chosen period, at least 30 days.
  const patternDays = Math.max(range, DEFAULT_RANGE);
  const patternPosts = ownPosts.filter((p) => p.takenAt.getTime() >= now.getTime() - patternDays * 86400_000);
  const window = bestWindow(patternPosts) ?? null;

  return {
    account: {
      username: account.username,
      followers: account.followers,
      source: account.source,
      lastSyncedAt: account.lastSyncedAt,
    },
    range,
    kpis: kpis(ownPosts, snapshots, account.followers, range, now),
    // The phone card always shows the last 7 days.
    weekKpis: kpis(ownPosts, snapshots, account.followers, 7, now),
    views: {
      7: viewsByDay(ownPosts, 7, now),
      30: viewsByDay(ownPosts, 30, now),
      90: viewsByDay(ownPosts, 90, now),
    },
    heatmap: postingHeatmap(patternPosts),
    patternDays,
    bestWindow: window,
    feed: forYou(
      ownPosts,
      tracked.map((t) => ({ username: t.account.username, posts: t.account.posts })),
      window,
      now,
      range,
    ),
    trackedCount: tracked.length,
  };
}

export type HomeData = NonNullable<Awaited<ReturnType<typeof getHomeData>>>;
