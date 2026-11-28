import "server-only";
import { baselineViews } from "@/lib/insights/features";
import type { QueryPost } from "@/lib/insights/query";
import { db } from "../db";

const POST_FIELDS = {
  id: true,
  type: true,
  takenAt: true,
  caption: true,
  hookText: true,
  views: true,
  likes: true,
  comments: true,
  saves: true,
  ratio: true,
  lengthBucket: true,
  weekday: true,
  postedHour: true,
  hookType: true,
  audio: true,
  thumbnailUrl: true,
  permalink: true,
} as const;

export type AskContext = {
  userId: string;
  username: string;
  followers: number;
  source: "sample" | "hiker";
  syncedAt: Date | null;
  posts: QueryPost[];
  usual: number | null;
  competitors: { username: string; posts: QueryPost[] }[];
  preferredLang: string;
};

/** Everything a question about "my page" needs, loaded once per turn. */
export async function loadAskContext(userId: string, preferredLang: string): Promise<AskContext | null> {
  const profile = await db.creatorProfile.findUnique({ where: { userId }, include: { ownAccount: true } });
  const account = profile?.ownAccount;
  if (!account) return null;

  const since = new Date(Date.now() - 400 * 86400_000);
  const [posts, tracked] = await Promise.all([
    db.post.findMany({ where: { accountId: account.id, takenAt: { gte: since } }, orderBy: { takenAt: "desc" }, select: POST_FIELDS }),
    db.competitor.findMany({
      where: { userId },
      select: {
        account: {
          select: {
            username: true,
            posts: { where: { takenAt: { gte: new Date(Date.now() - 60 * 86400_000) } }, select: POST_FIELDS },
          },
        },
      },
    }),
  ]);

  return {
    userId,
    username: account.username,
    followers: account.followers,
    source: account.source,
    syncedAt: account.lastSyncedAt,
    posts,
    usual: baselineViews(posts),
    competitors: tracked.map((t) => ({ username: t.account.username, posts: t.account.posts })),
    preferredLang,
  };
}
