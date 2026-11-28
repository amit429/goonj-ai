import "server-only";
import { baselineViews } from "@/lib/insights/features";
import { nicheById } from "@/lib/onboarding/catalogue";
import { nicheChoicesSchema, pillarsSchema } from "@/lib/onboarding/schemas";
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
  /** Content pillars the creator ticked, and their niches (main first). */
  pillars: string[];
  niches: string[];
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

  const pillars = pillarsSchema.safeParse(profile?.pillars);
  const niches = nicheChoicesSchema.safeParse(profile?.niches);

  return {
    pillars: pillars.success ? pillars.data.filter((p) => p.selected).map((p) => p.label) : [],
    niches: niches.success ? niches.data.map((n) => nicheById(n.id)?.label ?? n.id) : [],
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
