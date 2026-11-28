import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { isPoint, type PointId } from "@/lib/linklab/points";
import type { CommentsRead, CompareRead, MediaSnap, OwnerSnap, ReportData, Stage, Stages, StageState, SummaryRead, UsualSnap, VideoRead } from "@/lib/linklab/types";
import { db } from "../db";

type Row = NonNullable<Awaited<ReturnType<typeof db.linkReport.findUnique>>>;
const json = (v: unknown) => v as Prisma.InputJsonValue;

export function toReport(r: Row): ReportData {
  return {
    id: r.id,
    url: r.url,
    kind: r.kind as ReportData["kind"],
    username: r.username,
    source: r.source,
    points: r.points.filter(isPoint) as PointId[],
    questions: r.questions,
    status: r.status as ReportData["status"],
    error: r.error,
    stages: (r.stages ?? {}) as Stages,
    saved: r.saved,
    createdAt: r.createdAt.toISOString(),
    media: r.media as MediaSnap | null,
    owner: r.owner as OwnerSnap | null,
    usual: r.usual as UsualSnap | null,
    comments: r.comments as CommentsRead | null,
    video: r.video as VideoRead | null,
    compare: r.compare as CompareRead | null,
    summary: r.summary as SummaryRead | null,
  };
}

export async function getReport(userId: string, id: string): Promise<ReportData | null> {
  const row = await db.linkReport.findFirst({ where: { id, userId } });
  return row ? toReport(row) : null;
}

/** One stage's state, written atomically so stages that run side by side can't overwrite each other. */
export async function setStage(id: string, stage: Stage, state: StageState, note?: string) {
  const patch = JSON.stringify({ [stage]: { state, ...(note ? { note } : {}) } });
  await db.$executeRaw`UPDATE link_reports SET stages = stages || ${patch}::jsonb, updated_at = now() WHERE id = ${id}::uuid`;
}

export async function patchReport(id: string, data: Prisma.LinkReportUpdateInput) {
  await db.linkReport.update({ where: { id }, data });
}

export const asJson = json;

export type ReportListItem = { id: string; kind: string; username: string | null; title: string; views: number | null; status: string; saved: boolean; createdAt: string; points: string[] };

export async function listReports(userId: string, limit = 24): Promise<ReportListItem[]> {
  const rows = await db.linkReport.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: limit, select: { id: true, kind: true, username: true, status: true, saved: true, createdAt: true, points: true, media: true, owner: true } });
  return rows.map((r) => {
    const media = r.media as MediaSnap | null;
    return {
      id: r.id,
      kind: r.kind,
      username: r.username,
      title: media ? media.hookText || media.caption.slice(0, 70) || "Post" : r.username ? `@${r.username}` : "Link",
      views: media?.views ?? null,
      status: r.status,
      saved: r.saved,
      createdAt: r.createdAt.toISOString(),
      points: r.points,
    };
  });
}
