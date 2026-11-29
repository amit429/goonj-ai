import type { Metadata } from "next";
import Link from "next/link";
import { Download, Mic } from "lucide-react";
import { BestTimeCard } from "@/components/home/best-time-card";
import { KpiCard } from "@/components/home/kpi-card";
import { ForYouFeed, WeekCard, type FeedLink } from "@/components/home/mobile-home";
import { PhoneHeader, QuickChips } from "@/components/home/phone-header";
import { Rise } from "@/components/motion/rise";
import { BrandDealsCard, IdeasPipelineCard, TrackersCard, UpNextCard } from "@/components/home/module-cards";
import { daysUntil, fmtDay, formatInrShort } from "@/lib/deals/money";
import { dealStats } from "@/lib/deals/stats";
import { isOpen, STEP_LABELS } from "@/lib/deals/types";
import { loadDeals } from "@/server/deals/queries";
import { RangeSelect } from "@/components/home/range-select";
import { ViewsCard } from "@/components/home/views-card";
import { KeyStatusBanner } from "@/components/shell/key-status-banner";
import { Button } from "@/components/ui/button";
import { firstNameOf, formatCompact, greetingFor, longDayLabel } from "@/lib/format";
import { capabilities } from "@/server/capabilities";
import { getHomeData, parseRange } from "@/server/insights/home";
import { db } from "@/server/db";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage({ searchParams }: PageProps<"/home">) {
  const user = await requireUser();
  const range = parseRange((await searchParams).range);
  const data = await getHomeData(user.id, range);
  const now = new Date();
  const firstName = firstNameOf(user.name);

  if (!data) {
    return (
      <div className="mx-auto max-w-3xl py-16 text-center">
        <h1 className="text-3xl font-bold text-ink">Connect your Instagram to see your page here</h1>
        <Button asChild className="mt-6" size="xl">
          <Link href="/onboarding/instagram">Add my Instagram</Link>
        </Button>
      </div>
    );
  }

  const { kpis } = data;
  const grouped = await db.idea.groupBy({ by: ["status"], where: { userId: user.id }, _count: true });
  const pipeline = { idea: 0, scripting: 0, ready: 0, posted: 0, ...Object.fromEntries(grouped.map((g) => [g.status, g._count])) };
  const deals = await loadDeals(user.id);
  const ds = dealStats(deals);
  const dealsSummary = { confirmedInr: ds.confirmedThisMonth.inr, confirmedCount: ds.confirmedThisMonth.count, openInr: ds.openPipeline.inr, openCount: ds.openPipeline.count, awaitingInr: ds.awaiting.inr, awaitingCount: ds.awaiting.count };
  // Dates that matter in the next two weeks: deliverables, next steps, payments due.
  const upNext = deals.filter((d) => isOpen(d.step)).flatMap((d) => [
    ...d.milestones.filter((m) => !m.done && m.dueOn).map((m) => ({ on: m.dueOn!, text: `${d.brand}: ${m.title}`, href: `/deals?deal=${d.id}` })),
    ...(d.nextActionOn ? [{ on: d.nextActionOn, text: `${d.brand}: ${d.nextAction || "next step"}`, href: `/deals?deal=${d.id}` }] : []),
    ...d.payments.filter((p) => p.status !== "received" && p.dueOn).map((p) => ({ on: p.dueOn!, text: `${d.brand}: payment due`, href: `/deals?tab=payments&deal=${d.id}` })),
  ]).filter((i) => daysUntil(i.on) >= -1 && daysUntil(i.on) <= 14).sort((a, b) => a.on.localeCompare(b.on)).slice(0, 4);
  // The phone's "For you": what is working, then the deal and the date that need you.
  const dealFeed: FeedLink[] = deals.filter((d) => isOpen(d.step)).flatMap((d) => {
    const m = d.milestones.filter((x) => !x.done && x.dueOn).sort((x, y) => x.dueOn!.localeCompare(y.dueOn!))[0];
    return m ? [{ kind: "deal" as const, title: `${d.brand}: ${m.title} due ${fmtDay(m.dueOn!)}`, meta: `${STEP_LABELS[d.step]}${d.feeInr ? ` · ${formatInrShort(d.feeInr)}` : ""}`, href: `/deals?deal=${d.id}`, due: m.dueOn! }] : [];
  }).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 2).map((x) => ({ kind: x.kind, title: x.title, meta: x.meta, href: x.href }));
  const phoneFeed: FeedLink[] = [...data.feed.slice(0, 2), ...dealFeed, ...data.feed.slice(2)];
  const nextUp = await db.idea.findFirst({ where: { userId: user.id, status: "ready" }, orderBy: { createdAt: "desc" }, select: { id: true, title: true } });
  const engagement = kpis.engagement.value;
  const period = range === 7 ? "last week" : `previous ${range} days`;
  const headline = range === 7 ? "this week" : `in the last ${range} days`;

  return (
    <div className="mx-auto max-w-[2200px] space-y-4 py-1">
      {/* ── Phone ─────────────────────────────────────────────── */}
      <div className="space-y-5 lg:hidden">
        <PhoneHeader greeting={greetingFor(now)} name={firstName} unread={phoneFeed.length > 0} />
        <KeyStatusBanner capabilities={capabilities} compact />
        <WeekCard kpis={data.weekKpis} week={data.views[7]} days={7} />
        <QuickChips />
        <ForYouFeed items={phoneFeed} />
      </div>

      {/* ── Desktop ───────────────────────────────────────────── */}
      <div className="hidden space-y-4 lg:block">
        <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <div>
            <p className="text-sm text-muted-foreground">
              {longDayLabel(now)} · {greetingFor(now)}, {firstName}
            </p>
            <h1 className="mt-1 text-[32px] font-bold xl:text-[40px] leading-tight tracking-tight text-ink">
              Here&rsquo;s what moved {headline}.
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <RangeSelect value={range} />
            <Button asChild variant="outline" className="h-10 rounded-xl bg-white">
              <a href={`/api/export/posts?range=${range}`} download>
                <Download /> Export
              </a>
            </Button>
            <Button className="h-10 rounded-xl" disabled title="Voice notes arrive with Ask">
              <Mic /> New voice note
            </Button>
          </div>
        </header>

        <KeyStatusBanner capabilities={capabilities} />

        <section className="grid grid-cols-2 gap-4 xl:grid-cols-4" aria-label="This period">
          <Rise index={0} className="grid"><KpiCard
            label="Followers"
            value={data.account.followers.toLocaleString("en-IN")}
            change={kpis.followers.change}
            unit="%"
            spark={kpis.followers.spark}
            days={range}
            sparkRelative
            footnote={
              kpis.followers.delta != null
                ? `${kpis.followers.delta >= 0 ? "+" : "−"}${Math.abs(kpis.followers.delta).toLocaleString("en-IN")} vs ${period}`
                : "Tracking starts today"
            }
          /></Rise>
          <Rise index={1} className="grid"><KpiCard
            label="Avg reel views"
            value={formatCompact(kpis.reelViews.value)}
            change={kpis.reelViews.change}
            unit="%"
            spark={kpis.reelViews.spark}
            days={range}
            footnote={`Usual: ${formatCompact(kpis.reelViews.usual)}`}
          /></Rise>
          <Rise index={2} className="grid"><KpiCard
            label="Engagement rate"
            value={engagement != null ? `${(engagement * 100).toFixed(1)}%` : "—"}
            change={kpis.engagement.change}
            unit="pt"
            spark={kpis.engagement.spark}
            days={range}
            sparkKind="pct"
            footnote="Likes + comments ÷ views"
          /></Rise>
          <Rise index={3} className="grid"><KpiCard
            label="Saves"
            value={kpis.saves.value != null ? kpis.saves.value.toLocaleString("en-IN") : "—"}
            change={kpis.saves.change}
            unit="%"
            spark={kpis.saves.spark}
            days={range}
            footnote={kpis.saves.posts ? `Public saves on ${kpis.saves.posts} posts` : "Not shown for these posts"}
          /></Rise>
        </section>

        <section className="grid grid-cols-12 gap-4">
          <Rise index={4} className="col-span-12 grid 2xl:col-span-5">
            <ViewsCard key={range} series={data.views} initialRange={range} />
          </Rise>
          <Rise index={5} className="col-span-7 grid 2xl:col-span-4">
            <BestTimeCard heatmap={data.heatmap} bestWindow={data.bestWindow} days={data.patternDays} />
          </Rise>
          <Rise index={6} className="col-span-5 grid 2xl:col-span-3">
            <TrackersCard />
          </Rise>
        </section>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Rise index={7} className="grid"><IdeasPipelineCard counts={pipeline} next={nextUp} /></Rise>
          <Rise index={8} className="grid"><UpNextCard items={upNext} /></Rise>
          <Rise index={9} className="grid md:col-span-2 xl:col-span-1 [&>*]:h-full"><BrandDealsCard summary={dealsSummary} /></Rise>
        </section>

        <p className="text-right text-xs text-muted-foreground">
          @{data.account.username} · {data.account.source === "sample" ? "sample data" : "public data via HikerAPI"}
          {data.account.lastSyncedAt &&
            ` · synced ${new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(data.account.lastSyncedAt)}`}
        </p>
      </div>
    </div>
  );
}
