"use client";

import { useState } from "react";
import { formatCompact } from "@/lib/format";
import type { Range, ViewsSeries } from "@/lib/insights/home-stats";
import { cn } from "@/lib/utils";

const TABS: { range: Range; label: string }[] = [
  { range: 7, label: "7D" },
  { range: 30, label: "30D" },
  { range: 90, label: "90D" },
];

/** A round axis ceiling: 1.2M → 1.5M, 83K → 100K, so the grid lines read cleanly. */
function niceCeil(v: number) {
  if (v <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(v));
  const f = v / pow;
  return ([1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => f <= n) ?? 10) * pow;
}

/** "Reel views by day": the views of the reels posted each day (or week, for 90D). Hover for the numbers. */
export function ViewsCard({ series, initialRange }: { series: Record<Range, ViewsSeries>; initialRange: Range }) {
  const [range, setRange] = useState<Range>(initialRange);
  const [hover, setHover] = useState<number | null>(null);
  const { bars, takeaway, total } = series[range];
  const max = Math.max(...bars.map((b) => b.views), 0);
  const best = bars.findIndex((b) => b.views === max && max > 0);
  const weekly = range === 90;
  const reelCount = bars.reduce((n, b) => n + b.reels, 0);
  const active = bars.filter((b) => b.reels > 0).length;
  const avgPerBar = active ? Math.round(total / active) : 0;
  const ceil = niceCeil(max);
  // About six labels along the axis, whatever the range.
  const every = Math.max(1, Math.ceil(bars.length / 6));
  const h = hover != null ? bars[hover] : null;

  const stats = [
    { k: "Total views", v: formatCompact(total) },
    { k: "Reels posted", v: String(reelCount) },
    { k: weekly ? "Avg per week" : "Avg per posting day", v: formatCompact(avgPerBar) },
    { k: weekly ? "Best week" : "Best day", v: best >= 0 ? `${bars[best].label} · ${formatCompact(max)}` : "—" },
  ];

  return (
    <article className="surface flex flex-col p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold text-ink">Reel views by {weekly ? "week" : "day"}</h3>
        <div role="tablist" aria-label="Period" className="inline-flex rounded-xl bg-muted p-1">
          {TABS.map((t) => (
            <button
              key={t.range}
              role="tab"
              aria-selected={range === t.range}
              onClick={() => { setRange(t.range); setHover(null); }}
              className={cn("rounded-lg px-3 py-1 text-sm font-medium", range === t.range ? "bg-white text-ink shadow-sm" : "text-muted-foreground hover:text-ink")}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.k} className="min-w-0">
            <dt className="truncate text-xs text-muted-foreground">{s.k}</dt>
            <dd className="mt-0.5 truncate text-lg font-bold tabular-nums text-ink">{s.v}</dd>
          </div>
        ))}
      </dl>

      {max === 0 ? (
        <p className="flex flex-1 items-center justify-center py-16 text-sm text-muted-foreground">No reels posted in this period.</p>
      ) : (
        <div className="mt-4 flex min-h-56 flex-1 gap-2" role="group" aria-label="Reel views chart" onMouseLeave={() => setHover(null)}>
          {/* Axis */}
          <div className="flex w-9 shrink-0 flex-col justify-between pb-6 text-right text-[11px] tabular-nums text-muted-foreground">
            {[1, 0.5, 0].map((f) => <span key={f}>{f === 0 ? "0" : formatCompact(Math.round(ceil * f))}</span>)}
          </div>
          <div className="relative min-w-0 flex-1">
            <div className="absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between" aria-hidden>
              {[0, 1, 2].map((i) => <span key={i} className={cn("block border-t", i === 2 ? "border-border" : "border-dashed border-border/70")} />)}
            </div>
            {/* Average line */}
            {avgPerBar > 0 && (
              <span aria-hidden className="pointer-events-none absolute inset-x-0 border-t border-dashed border-violet/50" style={{ bottom: `calc(1.5rem + (100% - 1.5rem) * ${Math.min(1, avgPerBar / ceil)})` }} />
            )}
            <div className="absolute inset-x-0 top-0 bottom-0 flex items-stretch gap-[3px]">
              {bars.map((bar, i) => (
                <button
                  key={`${bar.label}-${i}`}
                  type="button"
                  onMouseEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  aria-label={`${weekly ? "Week of " : ""}${bar.label}: ${bar.views.toLocaleString("en-IN")} views from ${bar.reels} reel${bar.reels === 1 ? "" : "s"}`}
                  className="group relative flex min-w-0 flex-1 flex-col items-center justify-end outline-none"
                >
                  <span className="flex w-full flex-1 items-end pb-0">
                    <span
                      className={cn(
                        "w-full rounded-t-md transition-colors",
                        hover === i ? "bg-violet" : i === best ? "bg-violet" : "bg-violet-soft",
                        hover != null && hover !== i && i === best && "bg-violet/60",
                      )}
                      style={{ height: bar.views > 0 ? `${Math.max(3, (bar.views / ceil) * 100)}%` : "2px", opacity: bar.views > 0 ? 1 : 0.4 }}
                    />
                  </span>
                  <span className="h-6 w-full pt-1.5 text-center text-[11px] leading-none text-muted-foreground">
                    <span className="whitespace-nowrap">{i % every === 0 ? bar.label : ""}</span>
                  </span>
                </button>
              ))}
            </div>
            {h && hover != null && (
              <div
                role="status"
                className="pointer-events-none absolute top-0 z-10 w-44 -translate-y-1 rounded-xl bg-ink px-3 py-2 text-xs text-white shadow-xl"
                style={{ left: `clamp(0px, calc(${((hover + 0.5) / bars.length) * 100}% - 5.5rem), calc(100% - 11rem))` }}
              >
                <p className="font-semibold">{weekly ? `Week of ${h.label}` : h.label}</p>
                <p className="mt-1 flex justify-between"><span className="text-white/60">Views</span><span className="font-semibold tabular-nums">{h.views.toLocaleString("en-IN")}</span></p>
                <p className="flex justify-between"><span className="text-white/60">Reels</span><span className="tabular-nums">{h.reels}</span></p>
                {h.reels > 0 && avgPerBar > 0 && (
                  <p className="flex justify-between"><span className="text-white/60">vs average</span><span className="tabular-nums">{h.views >= avgPerBar ? "+" : "−"}{Math.abs(Math.round(((h.views - avgPerBar) / avgPerBar) * 100))}%</span></p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        <p className="text-ink/70">{takeaway ?? " "}</p>
        {max > 0 && <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className="inline-block w-4 border-t border-dashed border-violet/60" />average</p>}
      </div>
    </article>
  );
}
