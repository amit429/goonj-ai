import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReportView } from "@/components/linklab/report-view";
import type { Me } from "@/components/linklab/tabs/compare";
import { median } from "@/lib/insights/features";
import { windowOf } from "@/lib/linklab/metrics";
import { REPORT_TABS, type ReportTab } from "@/lib/linklab/types";
import { db } from "@/server/db";
import { getReport } from "@/server/linklab/reports";
import { env } from "@/server/env";
import { sampleExampleLinks } from "@/server/instagram/sample-data";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Link Lab report" };
// Reading a reel's video with Gemini can take a minute or more.
export const maxDuration = 150;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function loadMe(userId: string): Promise<Me | null> {
  const profile = await db.creatorProfile.findUnique({ where: { userId }, include: { ownAccount: true } });
  const account = profile?.ownAccount;
  if (!account) return null;
  const reels = await db.post.findMany({ where: { accountId: account.id, type: "reel", views: { not: null } }, orderBy: { takenAt: "desc" }, take: 12 });
  const by = new Map<string, number[]>();
  for (const r of reels) by.set(r.hookType, [...(by.get(r.hookType) ?? []), r.views as number]);
  const hookMix = [...by.entries()].map(([type, v]) => ({ type, reels: v.length, medianViews: Math.round(median(v) ?? 0) })).sort((a, b) => b.medianViews - a.medianViews);
  const best = [...reels].sort((a, b) => (b.views ?? 0) - (a.views ?? 0))[0];
  return { username: account.username, followers: account.followers, medianViews: median(reels.map((r) => r.views as number)), hookMix, window: best ? windowOf(best.weekday, best.postedHour) : null, source: account.source };
}

export default async function ReportPage({ params, searchParams }: PageProps<"/link-lab/[reportId]">) {
  const { reportId } = await params;
  if (!UUID.test(reportId)) notFound();
  const user = await requireUser();
  const report = await getReport(user.id, reportId);
  if (!report) notFound();
  const raw = (await searchParams).tab;
  const tab = REPORT_TABS.find((t) => t === raw) ?? ("summary" as ReportTab);
  return <ReportView initial={report} tab={tab} me={await loadMe(user.id)} diagnostics={env.DIAGNOSTICS_ENABLED} examples={sampleExampleLinks()} />;
}
