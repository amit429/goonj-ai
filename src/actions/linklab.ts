"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type ParsedLink, parseInstagramLink } from "@/lib/linklab/url";
import { COMMENT_SIZES } from "@/lib/linklab/comments";
import { type PointId, DEFAULT_POINTS, isPoint } from "@/lib/linklab/points";
import { parseReportCommand, type ReportCommand } from "@/lib/linklab/commands";
import { describeProviderError, ProviderError } from "@/lib/instagram/types";
import { STAGES, type ReportData, type ReportTab, type Stage } from "@/lib/linklab/types";
import { db } from "@/server/db";
import { providerForSource } from "@/server/instagram";
import { sampleFindPost, sampleProfile } from "@/server/instagram/sample-data";
import { syncAccount } from "@/server/instagram/sync";
import { answerAboutReport, answerQuestions, hooksInMyStyle, ideasFromReport } from "@/server/linklab/assist";
import { runStage } from "@/server/linklab/pipeline";
import { getReport, patchReport, setStage } from "@/server/linklab/reports";
import { writeSummary } from "@/server/linklab/summary";
import { readVideo } from "@/server/linklab/video";
import { sampleVideoFor } from "@/server/instagram/sample-data";
import { aiAvailable } from "@/server/ai/gemini";
import { getCurrentUser } from "@/server/session";
import { generateScriptFor } from "./ideas";

type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });
const FRESH_MS = 6 * 3600_000;

const pointsSchema = z.array(z.string()).transform((a) => a.filter(isPoint) as PointId[]);

/** Which data source can answer this link: the bundled samples, the live provider, or neither. */
function sourceFor(link: Extract<ParsedLink, { ok: true }>): { source: "sample" | "hiker" } | { error: string } {
  const sample = link.kind === "post" ? !!sampleFindPost(link.shortcode) : !!sampleProfile(link.username);
  if (sample) return { source: "sample" };
  if (providerForSource("hiker")) return { source: "hiker" };
  return { error: "Live Instagram lookups aren’t switched on here, so only the sample reels and creators work. Try one of the examples below." };
}

/** Starts a report for a pasted link. Same link, same user, within 6 hours: open the one already made (it costs nothing). */
export async function startReport(input: string, points: string[], questions: string[] = []): Promise<{ ok: true; id: string; reused: boolean } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const link = parseInstagramLink(input);
  if (!link.ok) return fail(link.error);
  const where = sourceFor(link);
  if ("error" in where) return fail(where.error);
  const chosen = pointsSchema.parse(points);
  const asks = z.array(z.string().trim().min(3).max(300)).max(4).parse(questions);
  const pts = chosen.length || asks.length ? chosen : DEFAULT_POINTS;

  const existing = await db.linkReport.findFirst({
    where: { userId: user.id, status: { not: "failed" }, createdAt: { gte: new Date(Date.now() - FRESH_MS) }, ...(link.kind === "post" ? { shortcode: link.shortcode } : { kind: "profile", username: link.username }) },
    orderBy: { createdAt: "desc" },
  });
  if (existing) {
    if (existing.points.join() !== pts.join() || existing.questions.join() !== asks.join()) await patchReport(existing.id, { points: pts, questions: asks });
    revalidatePath("/link-lab");
    return { ok: true, id: existing.id, reused: true };
  }
  const row = await db.linkReport.create({
    data: {
      userId: user.id,
      url: link.canonical,
      kind: link.kind === "profile" ? "profile" : "reel",
      shortcode: link.kind === "post" ? link.shortcode : null,
      username: link.kind === "profile" ? link.username : link.username,
      source: where.source,
      points: pts,
      questions: asks,
    },
  });
  revalidatePath("/link-lab");
  return { ok: true, id: row.id, reused: false };
}

/** One stage of the analysis. The page calls these in order and shows progress. */
export async function runReportStage(reportId: string, stage: Stage): Promise<{ ok: true; report: ReportData } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  if (!(STAGES as readonly string[]).includes(stage)) return fail("Unknown step.");
  const report = await runStage(user.id, z.string().uuid().parse(reportId), stage);
  return report ? { ok: true, report } : fail("That report is gone.");
}

export async function setReportPoints(reportId: string, points: string[], questions?: string[]): Promise<{ ok: true; report: ReportData } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const report = await getReport(user.id, z.string().uuid().parse(reportId));
  if (!report) return fail("That report is gone.");
  const pts = pointsSchema.parse(points);
  const asks = z.array(z.string().trim().min(3).max(300)).max(4).parse(questions ?? report.questions);
  if (pts.length === 0 && asks.length === 0) return fail("Keep at least one point.");
  await patchReport(report.id, { points: pts, questions: asks });
  // The short answer is rewritten for the new points; nothing is read again.
  await setStage(report.id, "summary", "pending");
  const fresh = (await getReport(user.id, report.id))!;
  const summary = await writeSummary({ ...fresh, points: pts }, user.preferredLang);
  const answers = asks.length ? await answerQuestions({ ...fresh, points: pts, questions: asks }, asks) : undefined;
  await patchReport(report.id, { summary: { ...summary, ...(answers ? { answers } : {}) } as never, status: "ready" });
  await setStage(report.id, "summary", "done");
  return { ok: true, report: (await getReport(user.id, report.id))! };
}

export async function toggleSaved(reportId: string): Promise<{ ok: true; saved: boolean } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const row = await db.linkReport.findFirst({ where: { id: z.string().uuid().parse(reportId), userId: user.id }, select: { id: true, saved: true } });
  if (!row) return fail("That report is gone.");
  await db.linkReport.update({ where: { id: row.id }, data: { saved: !row.saved } });
  revalidatePath("/link-lab");
  return { ok: true, saved: !row.saved };
}

export async function deleteReport(reportId: string): Promise<{ ok: true } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  await db.linkReport.deleteMany({ where: { id: z.string().uuid().parse(reportId), userId: user.id } });
  revalidatePath("/link-lab");
  return { ok: true };
}

/** "Turn into ideas for me": a few idea cards from what worked here, saved to the board. */
export async function reportToIdeas(reportId: string): Promise<{ ok: true; ideas: { id: string; title: string }[]; by: "gemini" | "rules" } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const report = await getReport(user.id, z.string().uuid().parse(reportId));
  if (!report) return fail("That report is gone.");
  try {
    const { drafts, by } = await ideasFromReport(report, user.id);
    if (drafts.length === 0) return fail("There isn't enough in this report to make ideas from yet.");
    const saved: { id: string; title: string }[] = [];
    for (const d of drafts) {
      const title = d.title.slice(0, 140);
      // The same idea isn't saved twice if the button is pressed again.
      const dupe = await db.idea.findFirst({ where: { userId: user.id, title, origin: "linklab" }, select: { id: true } });
      const idea = dupe ?? (await db.idea.create({ data: { userId: user.id, title, hook: d.hook, format: d.format, pillar: d.pillar, effort: d.effort, why: d.why, origin: "linklab" } }));
      saved.push({ id: idea.id, title });
    }
    revalidatePath("/ideas");
    return { ok: true, ideas: saved, by };
  } catch (error) {
    console.error("[linklab] ideas failed", error);
    return fail("Couldn't make ideas just now. Try again.");
  }
}

/** "Iska script likh ke do": an idea inspired by this reel, then a script for it. */
export async function scriptFromReport(reportId: string): Promise<{ ok: true; ideaId: string } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const report = await getReport(user.id, z.string().uuid().parse(reportId));
  if (!report?.media) return fail("Scripts come from a reel or post report.");
  const m = report.media;
  const how = report.video ? ` Structure: ${report.video.structure.map((s) => `${s.label} (${s.what})`).join(" → ")}.` : "";
  const title = `My take: ${m.hookText.slice(0, 80)}`.slice(0, 140);
  const dupe = await db.idea.findFirst({ where: { userId: user.id, title, origin: "linklab" }, select: { id: true } });
  const idea = dupe ?? (await db.idea.create({ data: { userId: user.id, title, hook: "", format: m.durationS ? `${Math.round(m.durationS)}s reel` : "Reel", pillar: "", effort: "Medium effort", why: `Inspired by @${report.owner?.username ?? "a creator"}'s reel.${how} Use the pattern and your own content; don't copy their words.`, origin: "linklab" } }));
  const wanted = m.durationS ? ([15, 30, 45, 60] as const).reduce((a, b) => (Math.abs(b - m.durationS!) < Math.abs(a - m.durationS!) ? b : a)) : 30;
  const lang = user.preferredLang === "hindi" ? "hindi" : user.preferredLang === "english" ? "english" : "hinglish";
  const r = await generateScriptFor(idea.id, { durationS: wanted, lang });
  return r.ok ? { ok: true, ideaId: idea.id } : r;
}

export async function hookInMyStyle(reportId: string): Promise<{ ok: true; hooks: { text: string; why: string }[] } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const report = await getReport(user.id, z.string().uuid().parse(reportId));
  if (!report) return fail("That report is gone.");
  try {
    const r = await hooksInMyStyle(report, user.id);
    return "error" in r ? fail(r.error) : { ok: true, hooks: r.hooks };
  } catch (error) {
    console.error("[linklab] hook style failed", error);
    return fail("Couldn't write those just now. Try again.");
  }
}

/** "Track @handle": the creator joins your competitors, so their new posts are watched. */
export async function trackOwner(reportId: string): Promise<{ ok: true; username: string; already: boolean } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const report = await getReport(user.id, z.string().uuid().parse(reportId));
  if (!report?.owner) return fail("There is no creator to track in this report.");
  const provider = providerForSource(report.source);
  if (!provider) return fail(describeProviderError("UNAVAILABLE"));
  try {
    const profile = await provider.getProfile(report.owner.username);
    const account = await syncAccount(db, provider, profile, { reels: 12, grid: 0 });
    const own = await db.creatorProfile.findUnique({ where: { userId: user.id }, select: { ownAccountId: true } });
    if (own?.ownAccountId === account.id) return fail("That's your own account.");
    const had = await db.competitor.findUnique({ where: { userId_accountId: { userId: user.id, accountId: account.id } } });
    if (!had) await db.competitor.create({ data: { userId: user.id, accountId: account.id, addedVia: "tap" } });
    return { ok: true, username: profile.username, already: !!had };
  } catch (error) {
    return fail(error instanceof ProviderError ? describeProviderError(error.code) : "Couldn't track that account just now.");
  }
}

export type CommandOutcome =
  | { ok: true; report?: ReportData; message?: string; tab?: ReportTab; points?: PointId[]; open?: string; answer?: string; hooks?: { text: string; why: string }[]; ideas?: { id: string; title: string }[]; changed?: boolean }
  | Fail;

/** One spoken command on a report page. */
export async function runReportCommand(reportId: string, text: string): Promise<CommandOutcome> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const said = z.string().trim().min(2).max(4000).safeParse(text);
  if (!said.success) return fail("I didn't catch that.");
  const id = z.string().uuid().parse(reportId);
  const report = await getReport(user.id, id);
  if (!report) return fail("That report is gone.");
  const cmd: ReportCommand = parseReportCommand(said.data);

  switch (cmd.kind) {
    case "tab": return { ok: true, tab: cmd.tab };
    case "add_points": {
      const next = [...new Set([...report.points, ...cmd.points])];
      const r = await setReportPoints(id, next);
      return r.ok ? { ok: true, report: r.report, points: next, message: `Added to the report: ${cmd.points.join(", ").replace(/_/g, " ")}.`, changed: true, tab: "summary" } : r;
    }
    case "script": {
      const r = await scriptFromReport(id);
      return r.ok ? { ok: true, open: `/ideas/${r.ideaId}`, message: "Script ready." } : r;
    }
    case "hook_style": {
      const r = await hookInMyStyle(id);
      return r.ok ? { ok: true, hooks: r.hooks, tab: "hook", message: "Here are three versions in your style." } : r;
    }
    case "ideas": {
      const r = await reportToIdeas(id);
      return r.ok ? { ok: true, ideas: r.ideas, message: `Saved ${r.ideas.length} idea${r.ideas.length === 1 ? "" : "s"} to your board.` } : r;
    }
    case "track": {
      const r = await trackOwner(id);
      return r.ok ? { ok: true, message: r.already ? `@${r.username} is already in your competitors.` : `Now tracking @${r.username}.` } : r;
    }
    case "save": {
      const r = await toggleSaved(id);
      return r.ok ? { ok: true, message: r.saved ? "Report saved." : "Report removed from saved.", changed: true } : r;
    }
    case "profile": {
      if (!report.owner) return fail("There is no creator in this report.");
      const r = await startReport(`https://www.instagram.com/${report.owner.username}/`, report.points);
      return r.ok ? { ok: true, open: `/link-lab/${r.id}`, message: `Reading @${report.owner.username}'s recent reels…` } : r;
    }
    default:
      try {
        return { ok: true, answer: await answerAboutReport(report, cmd.text) };
      } catch (error) {
        console.error("[linklab] question failed", error);
        return fail("Couldn't answer that just now. Try again.");
      }
  }
}

/**
 * Try one failed part again (the comments, the creator's reels or the video),
 * then rewrite the comparison and the short answer that depended on it.
 * Nothing that already worked is read again.
 */
export async function retryReportStage(reportId: string, stage: "owner" | "comments" | "video"): Promise<{ ok: true; report: ReportData } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  if (!["owner", "comments", "video"].includes(stage)) return fail("That step can't be retried.");
  const id = z.string().uuid().parse(reportId);
  const before = await getReport(user.id, id);
  if (!before) return fail("That report is gone.");
  await setStage(id, stage, "pending");
  await runStage(user.id, id, stage);
  for (const dependent of ["compare", "summary"] as const) {
    await setStage(id, dependent, "pending");
    await runStage(user.id, id, dependent);
  }
  const report = await getReport(user.id, id);
  return report ? { ok: true, report } : fail("That report is gone.");
}

/**
 * Read more of the comments than the first 30. The pages already read are
 * cached, so only the new pages are requested (15 comments each); the page
 * shows that cost before this is called.
 */
export async function readMoreComments(reportId: string, limit: number): Promise<{ ok: true; report: ReportData } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const size = z.number().refine((n) => (COMMENT_SIZES as readonly number[]).includes(n) && n > COMMENT_SIZES[0]).safeParse(limit);
  if (!size.success) return fail("Pick 100 or 300 comments.");
  const id = z.string().uuid().parse(reportId);
  const before = await db.linkReport.findFirst({ where: { id, userId: user.id }, select: { work: true } });
  if (!before) return fail("That report is gone.");
  await patchReport(id, { work: { ...((before.work as object | null) ?? {}), commentLimit: size.data } as never });
  await setStage(id, "comments", "pending");
  await runStage(user.id, id, "comments");
  // The short answer quotes the comment mood, so it is rewritten.
  await setStage(id, "summary", "pending");
  await runStage(user.id, id, "summary");
  const report = await getReport(user.id, id);
  return report ? { ok: true, report } : fail("That report is gone.");
}

const HOOK_READS_WANTED = 5;

/**
 * Reads the video of your next unread reel so "your average hook timing" has
 * something behind it. One reel per call (each takes a while with live data);
 * the page calls this until it says it is done. Sample reels cost nothing;
 * live ones cost 1 HikerAPI request each, plus one Gemini read.
 */
export async function measureNextHook(): Promise<{ ok: true; done: boolean; measured: number; wanted: number; title?: string } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const profile = await db.creatorProfile.findUnique({ where: { userId: user.id }, include: { ownAccount: true } });
  const account = profile?.ownAccount;
  if (!account) return fail("Connect your own Instagram account first.");
  const posts = await db.post.findMany({ where: { accountId: account.id, type: "reel" }, orderBy: { takenAt: "desc" }, take: 12 });
  const reads = await db.videoRead.findMany({ where: { source: account.source, igMediaId: { in: posts.map((p) => p.igMediaId) } }, select: { igMediaId: true } });
  const have = new Set(reads.map((r) => r.igMediaId));
  const measured = Math.min(have.size, HOOK_READS_WANTED);
  const next = posts.find((p) => !have.has(p.igMediaId));
  if (!next || measured >= HOOK_READS_WANTED) return { ok: true, done: true, measured, wanted: HOOK_READS_WANTED };

  try {
    let read;
    if (account.source === "sample") {
      const found = sampleFindPost(next.shortcode);
      if (!found) return fail("That sample reel isn't available.");
      read = { ...sampleVideoFor(found.post), by: "sample" as const, videoSeconds: found.post.durationS };
    } else {
      if (!aiAvailable()) return fail("Reading your reels' videos isn’t switched on here.");
      const provider = providerForSource("hiker");
      if (!provider?.getMediaByCode) return fail(describeProviderError("UNAVAILABLE"));
      const detail = await provider.getMediaByCode(next.shortcode);
      if (!detail.videoUrl) return fail("Instagram didn't give a video link for one of your reels.");
      read = await readVideo({ url: detail.videoUrl, caption: next.caption, durationS: next.durationS });
    }
    await db.videoRead.upsert({ where: { source_igMediaId: { source: account.source, igMediaId: next.igMediaId } }, create: { source: account.source, igMediaId: next.igMediaId, data: read as never }, update: { data: read as never } });
    revalidatePath("/link-lab");
    return { ok: true, done: measured + 1 >= HOOK_READS_WANTED, measured: measured + 1, wanted: HOOK_READS_WANTED, title: next.hookText || next.caption.slice(0, 50) };
  } catch (error) {
    console.error("[linklab] hook measure failed", error instanceof ProviderError ? error.code : error);
    return fail(error instanceof ProviderError ? describeProviderError(error.code) : error instanceof Error && error.message ? error.message : "Couldn't read that reel just now.");
  }
}

/** Recomputes the comparison after your hooks were measured, without reading anything again. */
export async function refreshCompare(reportId: string): Promise<{ ok: true; report: ReportData } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const id = z.string().uuid().parse(reportId);
  await setStage(id, "compare", "pending");
  const report = await runStage(user.id, id, "compare");
  if (!report) return fail("That report is gone.");
  // The short answer mentions the comparison, so it is rewritten too.
  await setStage(id, "summary", "pending");
  const done = await runStage(user.id, id, "summary");
  return done ? { ok: true, report: done } : fail("That report is gone.");
}
