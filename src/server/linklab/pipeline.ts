import "server-only";
import { featuresOf, HOOK_LABELS, hookTextOf, hookTypeOf, median, type HookType } from "@/lib/insights/features";
import { bestPostingTime } from "@/lib/insights/presets";
import { ProviderError } from "@/lib/instagram/types";
import { env } from "@/server/env";
import { describeStageError } from "@/lib/linklab/errors";
import { compareWithMine, hookMixOf, postingWindowOf, reelMetrics, windowOf, type MyReel } from "@/lib/linklab/metrics";
import type { CommentsRead, MediaSnap, OwnerSnap, ReportData, Stage, UsualSnap, VideoRead } from "@/lib/linklab/types";
import { aiAvailable } from "../ai/gemini";
import { withCallContext } from "../observability/calls";
import { db } from "../db";
import { providerForSource } from "../instagram";
import type { InstagramProvider } from "../instagram/provider";
import { sampleFindPost, sampleVideoFor } from "../instagram/sample-data";
import { loadAskContext } from "../ask/context";
import { readComments } from "./comments-ai";
import { answerQuestions } from "./assist";
import { asJson, getReport, patchReport, setStage, toReport } from "./reports";
import { writeSummary } from "./summary";
import { readVideo } from "./video";

const COMMENTS_TO_READ = 30;
const REELS_FOR_USUAL = 12;
/** A stage "running" for longer than this has been lost (the function that ran it was cut off). */
const STAGE_LOCK_MS = 3 * 60_000;

type Row = NonNullable<Awaited<ReturnType<typeof db.linkReport.findUnique>>>;
const hashtagsOf = (caption: string) => (caption.match(/#[\p{L}\p{N}_]+/gu) ?? []).map((h) => h.toLowerCase()).slice(0, 20);

function provider(row: Row): InstagramProvider {
  const p = providerForSource(row.source);
  if (!p) throw new ProviderError("UNAVAILABLE", "No live provider");
  return p;
}

// ─── Stages ─────────────────────────────────────────────────────────────────

async function stageMedia(row: Row) {
  const p = provider(row);
  if (row.kind === "profile") {
    const profile = await p.getProfile(row.username!);
    if (profile.isPrivate) throw new ProviderError("PRIVATE", "private");
    const owner: OwnerSnap = { username: profile.username, fullName: profile.fullName, followers: profile.followers, igUserId: profile.igUserId, profilePicUrl: profile.profilePicUrl, verified: profile.isVerified };
    await patchReport(row.id, { owner: asJson(owner), username: profile.username });
    return;
  }
  if (!p.getMediaByCode) throw new ProviderError("UNAVAILABLE", "Provider can't read single posts");
  const detail = await p.getMediaByCode(row.shortcode!);
  const profile = await p.getProfile(detail.owner.username);
  if (profile.isPrivate) throw new ProviderError("PRIVATE", "private");
  const f = featuresOf(detail.post, null);
  const post = detail.post;
  const media: MediaSnap = {
    shortcode: post.shortcode, permalink: post.permalink, type: post.type, takenAt: post.takenAt.toISOString(), caption: post.caption,
    hookText: f.hookText, hookType: f.hookType, durationS: post.durationS, audio: post.audio, audioName: post.audioName, thumbnailUrl: post.thumbnailUrl,
    views: post.views, likes: post.likes, comments: post.comments, saves: post.saves, shares: post.shares, hashtags: hashtagsOf(post.caption),
    weekday: f.weekday, postedHour: f.postedHour, igMediaId: post.igMediaId,
  };
  const owner: OwnerSnap = { username: profile.username, fullName: profile.fullName ?? detail.owner.fullName, followers: profile.followers, igUserId: profile.igUserId || detail.owner.igUserId, profilePicUrl: profile.profilePicUrl ?? detail.owner.profilePicUrl, verified: profile.isVerified };
  await patchReport(row.id, { kind: post.type === "reel" ? "reel" : "post", media: asJson(media), owner: asJson(owner), username: owner.username, work: asJson({ videoUrl: detail.videoUrl }) });
}

async function stageOwner(row: Row): Promise<string | undefined> {
  const owner = row.owner as OwnerSnap | null;
  if (!owner) throw new Error("owner missing");
  if (row.kind === "post") return "Photos and carousels don't show views, so there is no usual to compare with.";
  const reels = (await provider(row).listReels(owner.igUserId, { limit: REELS_FOR_USUAL })).filter((r) => r.views != null);
  const typed = reels.map((r) => ({ r, hookType: hookTypeOf(hookTextOf(r.caption)) as HookType, f: featuresOf(r, null) }));
  const usual: UsualSnap = {
    median: median(reels.map((r) => r.views as number)),
    reelsRead: reels.length,
    recent: typed.map(({ r, hookType }) => ({ shortcode: r.shortcode, title: hookTextOf(r.caption).slice(0, 70) || "Reel", views: r.views as number, takenAt: r.takenAt.toISOString(), hookType, durationS: r.durationS, comments: r.comments, likes: r.likes })),
    hookMix: hookMixOf(typed.map(({ r, hookType }) => ({ hookType, views: r.views as number }))) as UsualSnap["hookMix"],
    postingWindow: postingWindowOf(typed.map(({ r, f }) => ({ weekday: f.weekday, hour: f.postedHour, views: r.views as number }))),
  };
  await patchReport(row.id, { usual: asJson(usual) });
  return reels.length === 0 ? "No recent reels with views were found for this creator." : undefined;
}

async function stageComments(row: Row): Promise<string | undefined> {
  const media = row.media as MediaSnap | null;
  if (!media) return "No post to read comments from.";
  if (media.comments === 0) return "This post has no comments yet.";
  const p = provider(row);
  if (!p.listComments) return "This source can't read comments.";
  // The default sample, or the bigger one the creator asked for; never more than the post has.
  const wanted = (row.work as { commentLimit?: number } | null)?.commentLimit ?? COMMENTS_TO_READ;
  const { comments } = await p.listComments({ shortcode: media.shortcode, igMediaId: media.igMediaId }, { limit: Math.min(wanted, media.comments) });
  if (comments.length === 0) return "Instagram returned no comments for this post.";
  const read: CommentsRead = await readComments(comments.map((c) => ({ user: c.user, text: c.text, likes: c.likes })), media.comments);
  await patchReport(row.id, { comments: asJson(read) });
}

async function stageVideo(row: Row): Promise<string | undefined> {
  const media = row.media as MediaSnap | null;
  if (!media || media.type !== "reel") return "Only reels have a video to read.";

  const cached = await db.videoRead.findUnique({ where: { source_igMediaId: { source: row.source, igMediaId: media.igMediaId } } });
  if (cached) {
    await patchReport(row.id, { video: cached.data as never });
    return;
  }
  let read: VideoRead;
  if (row.source === "sample") {
    const found = sampleFindPost(media.shortcode);
    if (!found) return "No sample video for this reel.";
    read = { ...sampleVideoFor(found.post), by: "sample", videoSeconds: found.post.durationS };
  } else {
    if (!aiAvailable()) return "Reading the video isn’t switched on here.";
    const url = (row.work as { videoUrl?: string | null } | null)?.videoUrl;
    if (!url) return "Instagram didn't give a video link for this reel.";
    read = await readVideo({ url, caption: media.caption, durationS: media.durationS });
  }
  await db.videoRead.upsert({ where: { source_igMediaId: { source: row.source, igMediaId: media.igMediaId } }, create: { source: row.source, igMediaId: media.igMediaId, data: asJson(read) }, update: { data: asJson(read) } });
  await patchReport(row.id, { video: asJson(read) });
}

/** Your reels, with the hook timing of any of them that have been read. */
async function myReels(userId: string): Promise<{ reels: MyReel[]; yourWindow: string | null; followers: number | null }> {
  const profile = await db.creatorProfile.findUnique({ where: { userId }, include: { ownAccount: true } });
  const account = profile?.ownAccount;
  if (!account) return { reels: [], yourWindow: null, followers: null };
  const posts = await db.post.findMany({ where: { accountId: account.id, type: "reel" }, orderBy: { takenAt: "desc" }, take: 40 });
  const reads = await db.videoRead.findMany({ where: { source: account.source, igMediaId: { in: posts.map((p) => p.igMediaId) } } });
  const hookAt = new Map(reads.map((r) => [r.igMediaId, (r.data as VideoRead).hookAtS]));
  const reels: MyReel[] = posts.map((p) => ({ shortcode: p.shortcode, title: p.hookText || p.caption.slice(0, 70), views: p.views, ratio: p.ratio, durationS: p.durationS, comments: p.comments, hookType: p.hookType, permalink: p.permalink, hookAtS: hookAt.get(p.igMediaId) ?? null }));
  const ctx = await loadAskContext(userId, "hinglish");
  const win = ctx ? bestPostingTime(ctx.posts).window : null;
  return { reels, yourWindow: win?.label ?? null, followers: account.followers };
}

async function stageCompare(row: Row, userId: string): Promise<string | undefined> {
  const media = row.media as MediaSnap | null;
  if (!media || media.type !== "reel") return "Comparison is for reels.";
  const owner = row.owner as OwnerSnap | null;
  const usual = row.usual as UsualSnap | null;
  const video = row.video as VideoRead | null;
  const { reels, yourWindow } = await myReels(userId);
  if (reels.length === 0) return "Connect your own Instagram account first, so there is something to compare with.";
  const metrics = reelMetrics(media, usual, owner?.followers ?? null);
  const label = HOOK_LABELS[media.hookType];
  const compare = compareWithMine({ media, metrics, hookAtS: video?.hookAtS ?? null, hookLabel: label, mine: reels, yourWindow, theirWindow: usual?.postingWindow ?? windowOf(media.weekday, media.postedHour) });
  await patchReport(row.id, { compare: asJson(compare) });
}


async function stageSummary(row: Row, userId: string) {
  const fresh = (await db.linkReport.findUnique({ where: { id: row.id } }))!;
  const language = (await db.user.findUnique({ where: { id: userId }, select: { preferredLang: true } }))?.preferredLang ?? "hinglish";
  const summary = await writeSummary(
    { media: fresh.media as MediaSnap | null, owner: fresh.owner as OwnerSnap | null, usual: fresh.usual as UsualSnap | null, comments: fresh.comments as CommentsRead | null, video: fresh.video as VideoRead | null, compare: fresh.compare as never, points: fresh.points as never },
    language,
  );
  const answers = fresh.questions.length ? await answerQuestions(toReport(fresh), fresh.questions) : undefined;
  await patchReport(row.id, { summary: asJson({ ...summary, ...(answers ? { answers } : {}) }), status: "ready" });
}

// ─── Runner ─────────────────────────────────────────────────────────────────

/** The stages in order; a stage may run as soon as the ones it needs are done. */
export const STAGE_ORDER: Stage[] = ["media", "owner", "comments", "video", "compare", "summary"];

/**
 * Runs one stage of a report and records how it went. The first stage failing
 * fails the report (there is nothing to show); any other stage failing only
 * leaves its part empty with a plain reason.
 */
export async function runStage(userId: string, reportId: string, stage: Stage): Promise<ReportData | null> {
  const row = await db.linkReport.findFirst({ where: { id: reportId, userId } });
  if (!row) return null;
  const info = (row.stages as Record<string, { state?: string; at?: number }> | null)?.[stage];
  if (info?.state === "done" || info?.state === "skipped") return getReport(userId, reportId);
  // Already being worked on (a reload, or a second tab): don't start it twice. A stage stuck "running" for minutes is dead and is run again.
  if (info?.state === "running" && Date.now() - (info.at ?? 0) < STAGE_LOCK_MS) return getReport(userId, reportId);

  // Profiles have no reel to read comments or video from, and nothing to compare reel-by-reel.
  const skip = row.kind === "profile" && (stage === "comments" || stage === "video" || stage === "compare");
  if (skip) {
    await setStage(reportId, stage, "skipped", "Profile reports read the creator's recent reels instead.");
    return getReport(userId, reportId);
  }

  await setStage(reportId, stage, "running");
  // Every call to HikerAPI or Gemini made by this stage is recorded against this report and stage.
  await withCallContext({ userId, reportId, stage }, async () => {
    try {
      let message: string | undefined;
      switch (stage) {
        case "media": await stageMedia(row); break;
        case "owner": message = await stageOwner(row); break;
        case "comments": message = await stageComments(row); break;
        case "video": message = await stageVideo(row); break;
        case "compare": message = await stageCompare(row, userId); break;
        case "summary": await stageSummary(row, userId); break;
      }
      await setStage(reportId, stage, message ? "skipped" : "done", message);
    } catch (error) {
      console.error(`[linklab] ${stage} failed for ${reportId}`, error instanceof ProviderError ? `${error.code} ${error.meta.status ?? ""} ${error.meta.detail ?? ""}` : error);
      const { note, detail, code } = describeStageError(stage, error);
      // The HTTP status and the provider's own words are for developers (Diagnostics), not for visitors.
      await setStage(reportId, stage, "failed", note, env.DIAGNOSTICS_ENABLED ? detail : undefined, code);
      if (stage === "media") await patchReport(reportId, { status: "failed", error: note });
    }
  });
  return getReport(userId, reportId);
}
