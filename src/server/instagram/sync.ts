/**
 * Pulls an account's profile and posts through a provider, stores them, and
 * recomputes every post's features against the account's own baseline.
 * Voice turns only ever read what this wrote.
 *
 * Dependencies are passed in (db, provider) so the seed script and the app
 * share one code path.
 */
import type { PrismaClient } from "@/generated/prisma/client";
import { baselineViews, featuresOf } from "@/lib/insights/features";
import type { IgPost, IgProfile } from "@/lib/instagram/types";
import type { InstagramProvider } from "./provider";

export type SyncOptions = {
  /** Reels to fetch (they carry play counts). */
  reels?: number;
  /** Grid items to fetch (adds carousels and photos). 0 skips the grid. */
  grid?: number;
};

/** Saves (or refreshes) a profile without touching posts. */
export async function upsertProfile(db: PrismaClient, provider: InstagramProvider, profile: IgProfile) {
  const data = {
    username: profile.username,
    fullName: profile.fullName,
    biography: profile.biography,
    profilePicUrl: profile.profilePicUrl,
    followers: profile.followers,
    following: profile.following,
    mediaCount: profile.mediaCount,
    isVerified: profile.isVerified,
    isBusiness: profile.isBusiness,
    isPrivate: profile.isPrivate,
    category: profile.category,
    city: profile.city,
    externalUrl: profile.externalUrl,
  };
  return db.instagramAccount.upsert({
    where: { source_igUserId: { source: provider.source, igUserId: profile.igUserId } },
    create: { ...data, igUserId: profile.igUserId, source: provider.source },
    update: data,
  });
}

/** Reels first (they have view counts), then any grid items not already seen. */
function mergePosts(reels: IgPost[], grid: IgPost[]): IgPost[] {
  const byCode = new Map<string, IgPost>();
  for (const post of [...reels, ...grid]) if (!byCode.has(post.shortcode)) byCode.set(post.shortcode, post);
  return [...byCode.values()].sort((a, b) => b.takenAt.getTime() - a.takenAt.getTime());
}

export async function syncAccount(
  db: PrismaClient,
  provider: InstagramProvider,
  profile: IgProfile,
  { reels = 30, grid = 24 }: SyncOptions = {},
) {
  const account = await upsertProfile(db, provider, profile);

  const [reelPosts, gridPosts] = await Promise.all([
    provider.listReels(profile.igUserId, { limit: reels }),
    grid > 0 ? provider.listPosts(profile.igUserId, { limit: grid }).catch(() => []) : Promise.resolve([]),
  ]);
  const posts = mergePosts(reelPosts, gridPosts);
  const baseline = baselineViews(posts);

  await db.$transaction(
    posts.map((post) => {
      const features = featuresOf(post, baseline);
      const data = {
        shortcode: post.shortcode,
        type: post.type,
        takenAt: post.takenAt,
        caption: post.caption,
        durationS: post.durationS,
        audio: post.audio,
        audioName: post.audioName,
        thumbnailUrl: post.thumbnailUrl,
        permalink: post.permalink,
        views: post.views,
        likes: post.likes,
        comments: post.comments,
        source: provider.source,
        ...features,
      };
      return db.post.upsert({
        where: { accountId_igMediaId: { accountId: account.id, igMediaId: post.igMediaId } },
        create: { ...data, accountId: account.id, igMediaId: post.igMediaId },
        update: data,
      });
    }),
  );

  const today = new Date(new Date().toISOString().slice(0, 10));
  await db.followerSnapshot.upsert({
    where: { accountId_capturedOn: { accountId: account.id, capturedOn: today } },
    create: { accountId: account.id, capturedOn: today, followers: profile.followers },
    update: { followers: profile.followers },
  });

  return db.instagramAccount.update({
    where: { id: account.id },
    data: { lastSyncedAt: new Date() },
  });
}
