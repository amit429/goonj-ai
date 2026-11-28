import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { rerunResearch } from "@/server/research/pipeline";

export const maxDuration = 300;

/**
 * Re-runs the web part of briefs scheduled "monthly" that are due. Called daily
 * by Vercel Cron. It never runs Instagram scans, so it spends no HikerAPI
 * requests, and it refuses to run at all unless CRON_SECRET is set and sent.
 */
export async function GET(request: Request) {
  if (!env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const due = await db.researchBrief.findMany({ where: { schedule: "monthly", nextRunAt: { lte: new Date() } }, orderBy: { nextRunAt: "asc" }, take: 3, select: { id: true, userId: true } });
  const done: string[] = [];
  for (const b of due) {
    try {
      await rerunResearch(b.userId, b.id);
      done.push(b.id);
    } catch (error) {
      console.error("[research cron] failed for", b.id, error);
    }
  }
  return NextResponse.json({ due: due.length, rerun: done.length });
}
