import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Answer, BriefData, LinkedItem, Plan, ResearchStage, ResearchStages, Section, StageState, WebResult } from "@/lib/research/types";
import { db } from "../db";

type Row = NonNullable<Awaited<ReturnType<typeof db.researchBrief.findUnique>>>;
export const asJson = (v: unknown) => v as Prisma.InputJsonValue;
const TERMINAL = new Set(["done", "skipped", "failed"]);

/** A brief is finished once its answer has been written, even if it was never marked. */
export function isSettled(status: string, stages: ResearchStages): boolean {
  return status === "running" && TERMINAL.has(stages.answer?.state ?? "") && stages.answer?.state !== "failed";
}

export function toBrief(r: Row): BriefData {
  const stages = (r.stages ?? {}) as ResearchStages;
  const web = r.web as WebResult | null;
  return {
    id: r.id,
    question: r.question,
    title: r.title || r.question,
    status: isSettled(r.status, stages) ? "ready" : (r.status as BriefData["status"]),
    error: r.error,
    plan: r.plan as Plan | null,
    stages,
    web,
    sections: r.sections as Section[] | null,
    answer: r.answer as Answer | null,
    linked: (r.linked ?? []) as LinkedItem[],
    saved: r.saved,
    schedule: r.schedule === "monthly" ? "monthly" : null,
    nextRunAt: r.nextRunAt?.toISOString() ?? null,
    lastRunAt: r.lastRunAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
    sample: web?.by === "sample",
    igSource: ((r.work as { igSource?: "sample" | "hiker" } | null)?.igSource) ?? null,
  };
}

export async function getBrief(userId: string, id: string): Promise<BriefData | null> {
  const row = await db.researchBrief.findFirst({ where: { id, userId } });
  if (!row) return null;
  if (isSettled(row.status, (row.stages ?? {}) as ResearchStages)) await db.researchBrief.update({ where: { id }, data: { status: "ready" } }).catch(() => {});
  return toBrief(row);
}

/** One stage's state, written atomically so stages running side by side can't overwrite each other. */
export async function setStage(id: string, stage: ResearchStage, state: StageState, note?: string, detail?: string) {
  const patch = JSON.stringify({ [stage]: { state, at: Date.now(), ...(note ? { note } : {}), ...(detail ? { detail: detail.slice(0, 300) } : {}) } });
  await db.$executeRaw`UPDATE research_briefs SET stages = stages || ${patch}::jsonb, updated_at = now() WHERE id = ${id}::uuid`;
}

export const patchBrief = (id: string, data: Prisma.ResearchBriefUpdateInput) => db.researchBrief.update({ where: { id }, data });

export type BriefListItem = { id: string; title: string; status: string; saved: boolean; schedule: string | null; nextRunAt: string | null; sources: number; kinds: string[]; createdAt: string; sample: boolean };

export async function listBriefs(userId: string, limit = 40): Promise<BriefListItem[]> {
  const rows = await db.researchBrief.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: limit, select: { id: true, title: true, question: true, status: true, saved: true, schedule: true, nextRunAt: true, createdAt: true, web: true, plan: true, stages: true } });
  return rows.map((r) => {
    const web = r.web as WebResult | null;
    const plan = r.plan as Plan | null;
    const stages = (r.stages ?? {}) as ResearchStages;
    return {
      id: r.id, title: r.title || r.question, status: isSettled(r.status, stages) ? "ready" : r.status, saved: r.saved, schedule: r.schedule,
      nextRunAt: r.nextRunAt?.toISOString() ?? null, sources: web?.sources.length ?? 0, createdAt: r.createdAt.toISOString(), sample: web?.by === "sample",
      kinds: [plan?.web ? "web" : null, plan?.niche ? "instagram" : null].filter((x): x is string => !!x),
    };
  });
}
