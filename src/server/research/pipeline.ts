import "server-only";
import { env } from "@/server/env";
import { describeProviderError, ProviderError } from "@/lib/instagram/types";
import { buildSections, mineSection } from "@/lib/research/sections";
import { planCost } from "@/lib/research/plan";
import type { BriefData, ResearchStage, Section } from "@/lib/research/types";
import { SCAN_REQUESTS } from "@/lib/research/types";
import { db } from "../db";
import { providerForSource } from "../instagram";
import { withCallContext } from "../observability/calls";
import { buildAnswer } from "./answer";
import { loadMineStats } from "./mine";
import { makePlan } from "./planner";
import { isScanCached, readCachedScan, scanNiche } from "./scan";
import { asJson, getBrief, patchBrief, setStage } from "./store";
import { researchWeb } from "./web";

/** A stage "running" longer than this was lost (the function that ran it was cut off). */
const STAGE_LOCK_MS = 3 * 60_000;
const RERUN_DAYS = 30;

type Row = NonNullable<Awaited<ReturnType<typeof db.researchBrief.findUnique>>>;
type Work = { igSource?: "sample" | "hiker"; confirmed?: boolean; contextId?: string };
const workOf = (r: Row) => (r.work ?? {}) as Work;

export function describeStageError(error: unknown): { note: string; detail?: string } {
  if (error instanceof ProviderError) return { note: describeProviderError(error.code), detail: [error.meta.status ? `HTTP ${error.meta.status}` : null, error.meta.endpoint, error.meta.detail].filter(Boolean).join(" · ") || error.message };
  const message = error instanceof Error ? error.message : "";
  // Messages written for the creator (web research off, no sample) are shown as they are.
  if (/Web research/.test(message)) return { note: message };
  return { note: "Couldn't finish this part. Try again.", detail: message.slice(0, 200) || undefined };
}

/** Where the Instagram data comes from: the creator's own source, so a demo account stays on sample data. */
async function igSourceFor(userId: string): Promise<"sample" | "hiker"> {
  const mine = await loadMineStats(userId);
  const live = !!providerForSource("hiker");
  if (mine?.source === "sample") return "sample";
  return live ? "hiker" : "sample";
}

async function ownContext(userId: string) {
  const profile = await db.creatorProfile.findUnique({ where: { userId }, select: { niches: true } });
  const niches = Array.isArray(profile?.niches) ? (profile!.niches as { id: string }[]).map((n) => n.id) : [];
  const mine = await loadMineStats(userId);
  return { niches, followers: mine?.followers ?? null, mine };
}

// ─── Stages ─────────────────────────────────────────────────────────────────

async function stagePlan(row: Row, userId: string) {
  const ctx = await ownContext(userId);
  let contextNote: string | undefined;
  const ctxId = workOf(row).contextId;
  if (ctxId) {
    const prev = await getBrief(userId, ctxId);
    if (prev) contextNote = `"${prev.title}"${prev.answer ? ` — ${prev.answer.short.map((s) => (s.t === "text" ? s.v : "")).join("").slice(0, 300)}` : ""}`;
  }
  const plan = await makePlan(row.question, { niches: ctx.niches, followers: ctx.followers, contextNote });
  const igSource = await igSourceFor(userId);
  const cached = plan.niche && igSource === "hiker" ? await isScanCached("hiker", plan.niche) : true;
  const cost = igSource === "hiker" ? planCost(plan, cached) : 0;
  const work = { ...workOf(row), igSource, cost };
  // Instagram requests are limited, so a plan that needs new ones waits for a go-ahead.
  const waits = !!plan.clarify || (cost > 0 && !work.confirmed);
  await patchBrief(row.id, { plan: asJson(plan), title: plan.title, work: asJson(work), status: waits ? "awaiting" : "running" });
}

async function stageWeb(row: Row, userId: string): Promise<string | undefined> {
  const plan = row.plan as BriefData["plan"];
  if (!plan?.web) return "This question is answered from Instagram data, so no web search was needed.";
  const ctx = await ownContext(userId);
  const web = await researchWeb(plan, { followers: ctx.followers, niches: ctx.niches });
  await patchBrief(row.id, { web: asJson(web) });
}

async function stageNiche(row: Row, userId: string): Promise<string | undefined> {
  const plan = row.plan as BriefData["plan"];
  if (!plan?.niche) return "This question needed no Instagram data.";
  const igSource = workOf(row).igSource ?? "sample";
  const provider = providerForSource(igSource);
  if (!provider) throw new ProviderError("UNAVAILABLE", "No Instagram provider");
  const mine = await loadMineStats(userId);
  const { scan } = await scanNiche({ provider, niche: plan.niche, exclude: new Set(mine ? [mine.username] : []) });
  const sections: Section[] = buildSections(scan, plan.niche.show, { min: plan.niche.minFollowers, max: plan.niche.maxFollowers });
  await patchBrief(row.id, { sections: asJson(sections) });
  if (scan.creators.length === 0) return igSource === "sample" ? "Live niche search isn’t switched on here, so only the sample niches (travel, food and fitness) can be searched." : "Instagram search found no public creators of this size for this niche. Try a broader range or a different phrase.";
}

async function stageMine(row: Row, userId: string): Promise<string | undefined> {
  const plan = row.plan as BriefData["plan"];
  if (!plan?.compareWithMine || !plan.niche) return "Not asked for.";
  const igSource = workOf(row).igSource ?? "sample";
  const mine = await loadMineStats(userId);
  const scan = await readCachedScan(igSource, plan.niche, new Set(mine ? [mine.username] : []));
  if (!scan || scan.creators.length === 0) return "There were no creators to compare with.";
  if (!mine || mine.medianViews == null) return "Connect your own Instagram account first, so there is something to compare with.";
  const sections = ((row.sections as Section[] | null) ?? []).filter((s) => s.kind !== "mine");
  await patchBrief(row.id, { sections: asJson([...sections, mineSection(scan, mine)]) });
}

async function stageAnswer(row: Row, userId: string) {
  const fresh = (await db.researchBrief.findUnique({ where: { id: row.id } }))!;
  const language = (await db.user.findUnique({ where: { id: userId }, select: { preferredLang: true } }))?.preferredLang ?? "hinglish";
  const answer = await buildAnswer({ plan: fresh.plan as never, web: fresh.web as never, sections: (fresh.sections as Section[] | null) ?? [], question: fresh.question, language });
  const now = new Date();
  await patchBrief(row.id, { answer: asJson(answer), status: "ready", lastRunAt: now, ...(fresh.schedule ? { nextRunAt: new Date(now.getTime() + RERUN_DAYS * 86_400_000) } : {}) });
}

// ─── Runner ─────────────────────────────────────────────────────────────────

/**
 * Runs one stage and records how it went. A failed stage leaves only its own
 * part empty; the answer is still written from whatever was found.
 */
export async function runResearchStage(userId: string, briefId: string, stage: ResearchStage): Promise<BriefData | null> {
  const row = await db.researchBrief.findFirst({ where: { id: briefId, userId } });
  if (!row) return null;
  const info = (row.stages as Record<string, { state?: string; at?: number }> | null)?.[stage];
  if (info?.state === "done" || info?.state === "skipped") return getBrief(userId, briefId);
  if (info?.state === "running" && Date.now() - (info.at ?? 0) < STAGE_LOCK_MS) return getBrief(userId, briefId);
  // After planning, nothing else runs until a plan that needs a go-ahead has one.
  if (stage !== "plan" && (row.status === "awaiting" || row.status === "planning")) return getBrief(userId, briefId);

  await setStage(briefId, stage, "running");
  await withCallContext({ userId, reportId: briefId, stage: `research/${stage}` }, async () => {
    try {
      let message: string | undefined;
      switch (stage) {
        case "plan": await stagePlan(row, userId); break;
        case "web": message = await stageWeb(row, userId); break;
        case "niche": message = await stageNiche(row, userId); break;
        case "mine": message = await stageMine(row, userId); break;
        case "answer": await stageAnswer(row, userId); break;
      }
      await setStage(briefId, stage, message ? "skipped" : "done", message);
    } catch (error) {
      console.error(`[research] ${stage} failed for ${briefId}`, error instanceof ProviderError ? `${error.code} ${error.meta.status ?? ""} ${error.meta.detail ?? ""}` : error);
      const { note, detail } = describeStageError(error);
      await setStage(briefId, stage, "failed", note, env.DIAGNOSTICS_ENABLED ? detail : undefined);
      if (stage === "plan") await patchBrief(briefId, { status: "failed", error: note });
    }
  });
  return getBrief(userId, briefId);
}

/**
 * Refreshes the web part of a brief and rewrites the answer. Instagram sections
 * are kept as they were, so this never spends Instagram requests. Used by the
 * "Re-run now" button and by the monthly schedule.
 */
export async function rerunResearch(userId: string, briefId: string): Promise<BriefData | null> {
  const row = await db.researchBrief.findFirst({ where: { id: briefId, userId } });
  if (!row) return null;
  for (const stage of ["web", "answer"] as const) {
    await setStage(briefId, stage, "pending");
    await runResearchStage(userId, briefId, stage);
  }
  return getBrief(userId, briefId);
}

export { SCAN_REQUESTS };
