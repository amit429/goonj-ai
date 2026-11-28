import { ArrowUpRight, Clock, Swords, TrendingDown } from "lucide-react";
import { formatCompact } from "@/lib/format";
import type { FeedItem, Kpis, ViewsSeries } from "@/lib/insights/home-stats";
import { cn } from "@/lib/utils";

/** The dark "Last 7 days" card from the phone design. */
export function WeekCard({ kpis, week, days }: { kpis: Kpis; week: ViewsSeries; days: number }) {
  const max = Math.max(...week.bars.map((b) => b.views), 0);
  const best = week.bars.findIndex((b) => b.views === max && max > 0);
  const change = kpis.reelViews.change;
  return (
    <section className="rounded-3xl bg-ink p-5 text-white">
      <div className="flex items-center justify-between text-sm">
        <span className="text-white/60">Last {days} days</span>
        {change != null && (
          <span className={cn("font-semibold", change >= 0 ? "text-lime" : "text-red-400")}>
            {change >= 0 ? "▲" : "▼"} {Math.abs(change).toFixed(0)}%
          </span>
        )}
      </div>
      <p className="mt-2 text-4xl font-bold tracking-tight">
        {formatCompact(week.total)} <span className="text-base font-normal text-white/60">views</span>
      </p>
      <div className={cn("mt-4 flex h-16 items-end", week.bars.length > 14 ? "gap-[3px]" : "gap-1.5")} aria-hidden>
        {week.bars.map((bar, i) => (
          <span
            key={i}
            className={cn("flex-1", week.bars.length > 14 ? "rounded-sm" : "rounded-md", i === best ? "bg-lime" : "bg-white/15")}
            style={{ height: `${max > 0 ? Math.max(30, (bar.views / max) * 100) : 30}%` }}
          />
        ))}
      </div>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-white/70">
        {kpis.followers.delta != null && (
          <span>
            <b className="text-white">
              {kpis.followers.delta >= 0 ? "+" : "−"}
              {formatCompact(Math.abs(kpis.followers.delta))}
            </b>{" "}
            followers
          </span>
        )}
        {kpis.engagement.value != null && (
          <span>
            <b className="text-white">{(kpis.engagement.value * 100).toFixed(1)}%</b> eng.
          </span>
        )}
        {kpis.saves.value != null && (
          <span>
            <b className="text-white">{formatCompact(kpis.saves.value)}</b> saves
          </span>
        )}
      </p>
    </section>
  );
}

const FEED_STYLE: Record<FeedItem["kind"], { label: string; icon: typeof Clock; tone: string; text: string }> = {
  breakout: { label: "Breakout", icon: ArrowUpRight, tone: "bg-lime-soft text-[#3f5a00]", text: "text-[#3f5a00]" },
  flop: { label: "Needs a look", icon: TrendingDown, tone: "bg-orange-soft text-[#b4600f]", text: "text-[#b4600f]" },
  competitor: { label: "Competitor", icon: Swords, tone: "bg-violet-soft text-violet", text: "text-violet" },
  "best-time": { label: "Best time", icon: Clock, tone: "bg-sky-soft text-sky", text: "text-sky" },
};

export function ForYouFeed({ items }: { items: FeedItem[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="for-you">
      <h2 id="for-you" className="mb-3 font-semibold text-ink">
        For you
      </h2>
      <ul className="space-y-3">
        {items.map((item, i) => {
          const style = FEED_STYLE[item.kind];
          const Icon = style.icon;
          const body = (
            <div className="surface flex gap-4 p-4">
              <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", style.tone)}>
                <Icon className="size-5" />
              </span>
              <div className="min-w-0">
                <p className={cn("text-xs font-bold uppercase tracking-wide", style.text)}>{style.label}</p>
                <p className="mt-1 text-[15px] leading-snug text-ink">{item.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{item.meta}</p>
              </div>
            </div>
          );
          return (
            <li key={i}>
              {item.permalink ? (
                <a href={item.permalink} target="_blank" rel="noreferrer">
                  {body}
                </a>
              ) : (
                body
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
