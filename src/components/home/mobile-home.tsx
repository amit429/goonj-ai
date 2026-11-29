import Link from "next/link";
import { ArrowUpRight, CalendarClock, Clock, IndianRupee, Sparkles, Swords, TrendingDown } from "lucide-react";
import { formatCompact } from "@/lib/format";
import type { FeedItem, Kpis, ViewsSeries } from "@/lib/insights/home-stats";
import { cn } from "@/lib/utils";

/** The dark "Last 7 days" card from the phone design. */
export function WeekCard({ kpis, week, days }: { kpis: Kpis; week: ViewsSeries; days: number }) {
  const max = Math.max(...week.bars.map((b) => b.views), 0);
  const best = week.bars.findIndex((b) => b.views === max && max > 0);
  const change = kpis.reelViews.change;
  return (
    <section aria-label={`Last ${days} days`} className="rounded-[28px] bg-ink p-5 text-white">
      <div className="flex items-center justify-between text-[15px]">
        <span className="text-white/60">Last {days} days</span>
        {change != null && (
          <span className={cn("font-semibold", change >= 0 ? "text-lime" : "text-red-400")}>
            {change >= 0 ? "▲" : "▼"} {Math.abs(change).toFixed(0)}%
          </span>
        )}
      </div>
      <p className="mt-2 text-[44px] font-bold leading-none tracking-tight">
        {formatCompact(week.total)} <span className="text-lg font-normal text-white/60">views</span>
      </p>
      {max === 0 ? (
        <p className="mt-5 rounded-xl bg-white/10 px-4 py-3 text-sm text-white/70">No reels posted in the last {days} days. Post one and your numbers start here.</p>
      ) : (
        <div className="mt-5 flex h-[68px] items-end gap-2" aria-hidden>
          {week.bars.map((bar, i) => (
            <span
              key={i}
              className={cn("flex-1 rounded-lg", i === best ? "bg-lime" : "bg-white/20")}
              style={{ height: `${Math.max(32, (bar.views / max) * 100)}%` }}
            />
          ))}
        </div>
      )}
      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[15px] text-white/70">
        {kpis.followers.delta != null && (
          <span><b className="text-white">{kpis.followers.delta >= 0 ? "+" : "−"}{formatCompact(Math.abs(kpis.followers.delta))}</b> followers</span>
        )}
        {kpis.engagement.value != null && <span><b className="text-white">{(kpis.engagement.value * 100).toFixed(1)}%</b> eng.</span>}
        {kpis.saves.value != null && <span><b className="text-white">{formatCompact(kpis.saves.value)}</b> saves</span>}
      </p>
    </section>
  );
}

const FEED_STYLE: Record<FeedItem["kind"], { label: string; icon: typeof Clock; tone: string; text: string }> = {
  breakout: { label: "Breakout", icon: ArrowUpRight, tone: "bg-lime-soft text-[#3f5a00]", text: "text-[#3f5a00]" },
  flop: { label: "Needs a look", icon: TrendingDown, tone: "bg-orange-soft text-[#b4600f]", text: "text-[#b4600f]" },
  competitor: { label: "Competitor", icon: Swords, tone: "bg-violet-soft text-violet", text: "text-violet" },
  "best-time": { label: "Best time", icon: Clock, tone: "bg-sky-soft text-sky", text: "text-sky" },
  deal: { label: "Brand deal", icon: IndianRupee, tone: "bg-orange-soft text-[#b4600f]", text: "text-[#9a4a12]" },
  next: { label: "Up next", icon: CalendarClock, tone: "bg-violet-soft text-violet", text: "text-violet" },
};

export type FeedLink = FeedItem & { href?: string };

export function ForYouFeed({ items }: { items: FeedLink[] }) {
  return (
    <section aria-labelledby="for-you" id="for-you" className="scroll-mt-4">
      <h2 id="for-you" className="mb-3 text-[15px] font-semibold text-ink/80">For you</h2>
      {items.length === 0 ? (
        <div className="surface flex flex-col items-center px-6 py-10 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-muted"><Sparkles className="size-5 text-ink" /></span>
          <p className="mt-3 font-semibold text-ink">Nothing new yet</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Breakouts, deal deadlines and what is coming up show here. Tap the mic and tell Goonj what you are working on.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item, i) => {
            const style = FEED_STYLE[item.kind];
            const Icon = style.icon;
            const body = (
              <div className="surface flex gap-4 p-4 transition-colors active:bg-accent/60">
                <span className={cn("grid size-12 shrink-0 place-items-center rounded-2xl", style.tone)}><Icon className="size-5" /></span>
                <div className="min-w-0">
                  <p className={cn("text-xs font-bold uppercase tracking-wide", style.text)}>{style.label}</p>
                  <p className="mt-1 text-[16px] leading-snug text-ink">{item.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{item.meta}</p>
                </div>
              </div>
            );
            return (
              <li key={i}>
                {item.href ? <Link href={item.href}>{body}</Link> : item.permalink ? <a href={item.permalink} target="_blank" rel="noreferrer">{body}</a> : body}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

