import Link from "next/link";
import { formatCompact } from "@/lib/format";
import { HOOK_LABELS } from "@/lib/insights/features";
import { reelMetrics } from "@/lib/linklab/metrics";
import type { ReportData } from "@/lib/linklab/types";
import { ReelBars } from "@/components/linklab/charts";
import { Card, IST_DATE, IST_DATETIME, Missing, Stat } from "@/components/linklab/tabs/shared";
import { cn } from "@/lib/utils";

const n1 = (n: number | null) => (n == null ? "—" : n.toFixed(1).replace(/\.0$/, ""));
const reelUrl = (code: string) => `/link-lab?url=${encodeURIComponent(`https://www.instagram.com/reel/${code}/`)}`;

function RecentTable({ report, activeCode }: { report: ReportData; activeCode: string | null }) {
  const u = report.usual!;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm [&_td:not(:first-child)]:whitespace-nowrap [&_th]:whitespace-nowrap">
        <thead className="text-xs text-muted-foreground"><tr><th className="py-2 pr-3 font-medium">Reel</th><th className="px-3 font-medium">Posted</th><th className="px-3 text-right font-medium">Views</th><th className="px-3 text-right font-medium">vs usual</th><th className="px-3 text-right font-medium">Comments</th><th className="px-3 font-medium">Hook</th><th className="pl-3 font-medium"><span className="sr-only">Open</span></th></tr></thead>
        <tbody>
          {u.recent.map((r) => (
            <tr key={r.shortcode} className={cn("border-t border-border transition-colors hover:bg-accent/50", r.shortcode === activeCode && "bg-violet-soft/60 hover:bg-violet-soft/60")}>
              <td title={r.title} className="w-full max-w-0 truncate py-2.5 pr-3 font-medium text-ink">{r.title}</td>
              <td className="px-3 text-muted-foreground">{IST_DATE(r.takenAt)}</td>
              <td className="px-3 text-right tabular-nums">{formatCompact(r.views)}</td>
              <td className="px-3 text-right tabular-nums">{u.median ? `${n1(r.views / u.median)}×` : "—"}</td>
              <td className="px-3 text-right tabular-nums">{formatCompact(r.comments)}</td>
              <td className="px-3 text-muted-foreground">{HOOK_LABELS[r.hookType]}</td>
              <td className="pl-3 text-right">{r.shortcode === activeCode ? <span className="text-xs font-semibold text-violet">This reel</span> : <Link href={reelUrl(r.shortcode)} className="text-xs font-semibold text-violet hover:underline">Report</Link>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function MetricsTab({ report }: { report: ReportData }) {
  const m = report.media;
  const u = report.usual;

  if (!m) {
    if (!u) return <Missing report={report} stage="owner" what="Their reels" />;
    const best = [...u.recent].sort((a, b) => b.views - a.views)[0];
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Followers" value={formatCompact(report.owner?.followers)} />
          <Stat label="Usual views" value={formatCompact(u.median)} sub={`median of ${u.reelsRead} reels`} />
          <Stat label="Best recent reel" value={best ? formatCompact(best.views) : "—"} sub={best ? `${n1(u.median ? best.views / u.median : null)}× their usual` : undefined} />
          <Stat label="Posts best" value={u.postingWindow ?? "—"} />
        </div>
        <Card title="Recent reels" aside="open any to get its own report"><RecentTable report={report} activeCode={null} /></Card>
      </div>
    );
  }

  const x = reelMetrics(m, u, report.owner?.followers ?? null);
  const isReel = m.type === "reel";
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Views" value={formatCompact(m.views)} sub={isReel ? (x.viewsPerDay != null ? `${formatCompact(x.viewsPerDay)} a day over ${x.ageDays} days` : undefined) : "not shown for this format"} />
        <Stat label="Likes" value={formatCompact(m.likes)} sub={x.likeRate != null ? `${n1(x.likeRate)}% of views` : undefined} />
        <Stat label="Comments" value={formatCompact(m.comments)} sub={x.commentsPer1k != null ? `${n1(x.commentsPer1k)} per 1K views` : undefined} />
        <Stat label="Engagement" value={x.engagement != null ? `${n1(x.engagement)}%` : "—"} sub="(likes + comments) ÷ views" />
        <Stat label="Saves" value={m.saves != null ? formatCompact(m.saves) : "—"} sub={x.savesPer1k != null ? `${n1(x.savesPer1k)} per 1K views` : "not public for this post"} />
        <Stat label="Shares" value={m.shares != null ? formatCompact(m.shares) : "—"} sub={x.sharesPer1k != null ? `${n1(x.sharesPer1k)} per 1K views` : "not public for this post"} />
        <Stat label="Vs their usual" value={x.ratio != null ? `${n1(x.ratio)}×` : "—"} sub={x.usual ? `usual ${formatCompact(x.usual)} views` : undefined} tone={x.ratio != null ? (x.ratio >= 1.5 ? "good" : x.ratio < 0.8 ? "bad" : undefined) : undefined} />
        <Stat label="Reach of followers" value={x.reachOfFollowers != null ? `${x.reachOfFollowers}%` : "—"} sub="views ÷ their followers" />
      </div>

      {isReel && (u && u.recent.length > 0 ? (
        <Card title="Against their recent reels" aside={x.rank ? `#${x.rank.position} of ${x.rank.of}` : undefined}>
          <div className="mt-6"><ReelBars bars={[...u.recent].reverse().map((r) => ({ code: r.shortcode, views: r.views, title: r.title }))} usual={u.median} activeCode={m.shortcode} height={140} /></div>
          <p className="mt-3 text-xs text-muted-foreground">Their last {u.reelsRead} reels, oldest to newest. The highlighted bar is this one; the dashed line is their median.</p>
          <div className="mt-4"><RecentTable report={report} activeCode={m.shortcode} /></div>
        </Card>
      ) : <Missing report={report} stage="owner" what="Their recent reels" />)}

      <Card title="About the post">
        <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
          {[
            ["Posted", IST_DATETIME(m.takenAt) + " IST"],
            ["Format", m.type === "reel" ? "Reel" : m.type === "carousel" ? "Carousel" : "Photo"],
            ["Length", m.durationS ? `${Math.round(m.durationS)} seconds` : "—"],
            ["Audio", m.audio === "licensed" ? `Licensed${m.audioName ? ` — ${m.audioName}` : ""}` : m.audio === "original" ? "Original audio" : "—"],
            ["Caption", `${m.caption.length} characters · ${m.hashtags.length} hashtags`],
            ["Hook by caption", HOOK_LABELS[m.hookType]],
            ["Creator", report.owner ? `@${report.owner.username} · ${formatCompact(report.owner.followers)} followers` : "—"],
            ["Link", m.permalink.replace("https://www.", "")],
          ].map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-b border-border/60 py-1.5"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-medium text-ink">{v}</dd></div>)}
        </dl>
      </Card>
    </div>
  );
}
