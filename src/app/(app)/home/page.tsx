import type { Metadata } from "next";
import Link from "next/link";
import { Download, Mic } from "lucide-react";
import { BestTimeCard } from "@/components/home/best-time-card";
import { KpiCard } from "@/components/home/kpi-card";
import { ForYouFeed, WeekCard } from "@/components/home/mobile-home";
import { Rise } from "@/components/motion/rise";
import { BrandDealsCard, IdeasPipelineCard, TrackersCard, UpNextCard } from "@/components/home/module-cards";
import { daysUntil } from "@/lib/deals/money";
import { dealStats } from "@/lib/deals/stats";
import { isOpen } from "@/lib/deals/types";
import { loadDeals } from "@/server/deals/queries";
import { RangeSelect } from "@/components/home/range-select";
import { ViewsCard } from "@/components/home/views-card";
import { KeyStatusBanner } from "@/components/shell/key-status-banner";
import { UserMenu } from "@/components/shell/user-menu";
import { Button } from "@/components/ui/button";
import { firstNameOf, formatCompact, greetingFor, longDayLabel } from "@/lib/format";
import { capabilities } from "@/server/capabilities";
import { getHomeData, parseRange } from "@/server/insights/home";
import { db } from "@/server/db";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Home" };

const QUICK_ACTIONS = ["Brain dump", "Top hooks", "Plan week", "Log a deal"];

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
  const nextUp = await db.idea.findFirst({ where: { userId: user.id, status: "ready" }, orderBy: { createdAt: "desc" }, select: { id: true, title: true } });
  const engagement = kpis.engagement.value;
  const period = range === 7 ? "last week" : `previous ${range} days`;
  const headline = range === 7 ? "this week" : `in the last ${range} days`;

  return (
    <div className="mx-auto max-w-[2200px] space-y-4 py-1">
      {/* ── Phone ─────────────────────────────────────────────── */}
      <div className="space-y-5 lg:hidden">
        <div className="flex items-center gap-3">
          <UserMenu user={{ name: user.name, email: user.email, isDemo: user.isDemo }} compact />
          <div>
            <p className="text-sm text-muted-foreground">{greetingFor(now)}</p>
            <p className="text-xl font-bold text-ink">{firstName}</p>
          </div>
        </div>
        <KeyStatusBanner capabilities={capabilities} />
        <WeekCard kpis={kpis} week={data.views[range]} days={range} />
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Quick actions">
          {QUICK_ACTIONS.map((label) => (
            <span
              key={label}
              title="Coming with voice"
              className="shrink-0 rounded-full border border-border bg-white px-4 py-2 text-[15px] text-ink/50"
            >
              {label}
            </span>
          ))}
        </div>
        <ForYouFeed items={data.feed} />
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
