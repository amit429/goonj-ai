"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { normaliseQuestion, parseBriefCommand } from "@/lib/research/commands";
import { type BriefData, RESEARCH_STAGES, type LinkedItem } from "@/lib/research/types";
import { db } from "@/server/db";
import { ideasFromBrief } from "@/server/research/ideas";
import { rerunResearch, runResearchStage } from "@/server/research/pipeline";
import { asJson, getBrief, patchBrief, setStage } from "@/server/research/store";
import { getCurrentUser } from "@/server/session";

type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });
const FRESH_MS = 24 * 3600_000;
const uuid = z.string().uuid();

/**
 * Starts a brief from what was said or typed. The same question within 24 hours
 * opens the brief already made (briefs are cached per normalised question).
 */
export async function startResearch(text: string, contextId?: string | null): Promise<{ ok: true; id: string; reused: boolean } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const said = z.string().trim().min(3).max(100_000).safeParse(text);
  if (!said.success) return fail("Say a little more about what you want to know.");
  const norm = normaliseQuestion(said.data);

  const recent = await db.researchBrief.findMany({ where: { userId: user.id, status: { in: ["ready", "running", "awaiting"] }, createdAt: { gte: new Date(Date.now() - FRESH_MS) } }, orderBy: { createdAt: "desc" }, take: 30, select: { id: true, question: true } });
  const same = recent.find((r) => normaliseQuestion(r.question) === norm);
  if (same) return { ok: true, id: same.id, reused: true };

  const row = await db.researchBrief.create({ data: { userId: user.id, question: said.data.slice(0, 4000), title: said.data.slice(0, 100), work: asJson({ contextId: contextId && uuid.safeParse(contextId).success ? contextId : undefined }) } });
  revalidatePath("/research");
  return { ok: true, id: row.id, reused: false };
}

/** One stage of the research. The page calls these in order and shows progress. */
export async function runResearchStageAction(briefId: string, stage: string): Promise<{ ok: true; brief: BriefData } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  if (!(RESEARCH_STAGES as readonly string[]).includes(stage)) return fail("Unknown step.");
  const brief = await runResearchStage(user.id, uuid.parse(briefId), stage as (typeof RESEARCH_STAGES)[number]);
  return brief ? { ok: true, brief } : fail("That brief is gone.");
}

/** The go-ahead for a plan that needs new Instagram requests: run all of it, or the web part only. */
export async function confirmResearch(briefId: string, mode: "full" | "webOnly"): Promise<{ ok: true; brief: BriefData } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const id = uuid.parse(briefId);
  const row = await db.researchBrief.findFirst({ where: { id, userId: user.id } });
  if (!row) return fail("That brief is gone.");
  const plan = row.plan as BriefData["plan"];
  if (!plan) return fail("This brief has no plan yet.");
  if (mode === "webOnly") {
    if (!plan.web) return fail("This question needs Instagram data, so there is no web-only version.");
    await patchBrief(id, { plan: asJson({ ...plan, niche: null, compareWithMine: false }), status: "running" });
  } else {
    await patchBrief(id, { work: asJson({ ...((row.work as object | null) ?? {}), confirmed: true }), status: "running" });
  }
  const brief = await getBrief(user.id, id);
  return brief ? { ok: true, brief } : fail("That brief is gone.");
}

export async function retryResearchStage(briefId: string, stage: "web" | "niche"): Promise<{ ok: true; brief: BriefData } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  if (!["web", "niche"].includes(stage)) return fail("That step can't be retried.");
  const id = uuid.parse(briefId);
  await setStage(id, stage, "pending");
  await runResearchStage(user.id, id, stage);
  for (const dependent of ["mine", "answer"] as const) {
    await setStage(id, dependent, "pending");
    await runResearchStage(user.id, id, dependent);
  }
  const brief = await getBrief(user.id, id);
  return brief ? { ok: true, brief } : fail("That brief is gone.");
}

export async function toggleBriefSaved(briefId: string): Promise<{ ok: true; saved: boolean } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const row = await db.researchBrief.findFirst({ where: { id: uuid.parse(briefId), userId: user.id }, select: { id: true, saved: true } });
  if (!row) return fail("That brief is gone.");
  await db.researchBrief.update({ where: { id: row.id }, data: { saved: !row.saved } });
  revalidatePath("/research");
  return { ok: true, saved: !row.saved };
}

/** "Re-run monthly": the web part is refreshed on a schedule. Instagram sections are never re-run automatically, so credits are never spent unasked. */
export async function setBriefSchedule(briefId: string, on: boolean): Promise<{ ok: true; schedule: "monthly" | null; nextRunAt: string | null } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const row = await db.researchBrief.findFirst({ where: { id: uuid.parse(briefId), userId: user.id }, select: { id: true, plan: true } });
  if (!row) return fail("That brief is gone.");
  if (on && !(row.plan as BriefData["plan"])?.web) return fail("Only briefs with a web part can be re-run on a schedule.");
  const next = on ? new Date(Date.now() + 30 * 86_400_000) : null;
  await db.researchBrief.update({ where: { id: row.id }, data: { schedule: on ? "monthly" : null, nextRunAt: next } });
  revalidatePath("/research");
  return { ok: true, schedule: on ? "monthly" : null, nextRunAt: next?.toISOString() ?? null };
}

/** Refresh the web part now. Instagram sections stay as they were. */
export async function rerunBriefNow(briefId: string): Promise<{ ok: true; brief: BriefData } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const brief = await rerunResearch(user.id, uuid.parse(briefId));
  revalidatePath("/research");
  return brief ? { ok: true, brief } : fail("That brief is gone.");
}

export async function deleteBrief(briefId: string): Promise<{ ok: true } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  await db.researchBrief.deleteMany({ where: { id: uuid.parse(briefId), userId: user.id } });
  revalidatePath("/research");
  return { ok: true };
}

/** "Isse mere liye ideas bana do": idea cards from what the brief found, saved to the board and linked back. */
export async function briefToIdeas(briefId: string): Promise<{ ok: true; ideas: { id: string; title: string }[]; by: "gemini" | "rules" } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const brief = await getBrief(user.id, uuid.parse(briefId));
  if (!brief?.answer) return fail("The brief isn't ready yet.");
  try {
    const { drafts, by } = await ideasFromBrief(brief, user.id);
    const saved: { id: string; title: string }[] = [];
    for (const d of drafts) {
      const title = d.title.slice(0, 140);
      const dupe = await db.idea.findFirst({ where: { userId: user.id, title, origin: "research" }, select: { id: true } });
      const idea = dupe ?? (await db.idea.create({ data: { userId: user.id, title, hook: d.hook, format: d.format, pillar: d.pillar, effort: d.effort, why: d.why, origin: "research" } }));
      saved.push({ id: idea.id, title });
    }
    const linked: LinkedItem[] = [...brief.linked];
    for (const i of saved) if (!linked.some((l) => l.id === i.id)) linked.push({ kind: "idea", id: i.id, label: i.title, href: `/ideas/${i.id}` });
    await patchBrief(brief.id, { linked: asJson(linked) });
    revalidatePath("/ideas");
    revalidatePath("/research");
    return { ok: true, ideas: saved, by };
  } catch (error) {
    console.error("[research] ideas failed", error);
    return fail("Couldn't make ideas just now. Try again.");
  }
}

export type BriefCommandOutcome = { ok: true; open?: string; message?: string; brief?: BriefData; ideas?: { id: string; title: string }[]; saved?: boolean } | Fail;

/** One spoken command while a brief is open. */
export async function runBriefCommand(briefId: string, text: string): Promise<BriefCommandOutcome> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const said = z.string().trim().min(2).max(100_000).safeParse(text);
  if (!said.success) return fail("I didn't catch that.");
  const id = uuid.parse(briefId);
  const cmd = parseBriefCommand(said.data);
  switch (cmd.kind) {
    case "ideas": {
      const r = await briefToIdeas(id);
      return r.ok ? { ok: true, ideas: r.ideas, message: `Saved ${r.ideas.length} idea${r.ideas.length === 1 ? "" : "s"} to your board.`, brief: (await getBrief(user.id, id)) ?? undefined } : r;
    }
    case "save": {
      const r = await toggleBriefSaved(id);
      return r.ok ? { ok: true, saved: r.saved, message: r.saved ? "Saved to your library." : "Removed from saved." } : r;
    }
    case "schedule": {
      const r = await setBriefSchedule(id, true);
      return r.ok ? { ok: true, message: "I'll refresh the web part of this brief every month." } : r;
    }
    default: {
      const r = await startResearch(cmd.text, id);
      return r.ok ? { ok: true, open: `/research/${r.id}`, message: r.reused ? "You asked this recently; opening it." : undefined } : r;
    }
  }
}
