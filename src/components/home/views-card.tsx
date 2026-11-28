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

/** "Reel views by day": views of the reels posted each day; the best bar highlighted. */
export function ViewsCard({ series, initialRange }: { series: Record<Range, ViewsSeries>; initialRange: Range }) {
  const [range, setRange] = useState<Range>(initialRange);
  const { bars, takeaway } = series[range];
  const max = Math.max(...bars.map((b) => b.views), 0);
  const best = bars.findIndex((b) => b.views === max && max > 0);
  const dense = bars.length > 14;

  return (
    <article className="surface flex flex-col p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold text-ink">Reel views by {range === 90 ? "week" : "day"}</h3>
        <div role="tablist" aria-label="Period" className="inline-flex rounded-xl bg-muted p-1">
          {TABS.map((t) => (
            <button
              key={t.range}
              role="tab"
              aria-selected={range === t.range}
              onClick={() => setRange(t.range)}
              className={cn(
                "rounded-lg px-2.5 py-1 text-sm font-medium",
                range === t.range ? "bg-white text-ink shadow-sm" : "text-muted-foreground hover:text-ink",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {max === 0 ? (
        <p className="flex flex-1 items-center justify-center py-16 text-sm text-muted-foreground">
          No reels posted in this period.
        </p>
      ) : (
        <div className="mt-4 flex h-52 items-end gap-1.5" role="img" aria-label="Reel views by posting day">
          {bars.map((bar, i) => (
            <div key={`${bar.label}-${i}`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
              {!dense && bar.views > 0 && (
                <span className="text-[11px] tabular-nums text-muted-foreground">{formatCompact(bar.views)}</span>
              )}
              <span
                title={`${bar.label}: ${bar.views.toLocaleString("en-IN")} views from ${bar.reels} reel${bar.reels === 1 ? "" : "s"}`}
                className={cn("w-full rounded-lg", i === best ? "bg-violet" : "bg-violet-soft", dense && "rounded-sm")}
                style={{ height: `${bar.views > 0 ? Math.max(6, (bar.views / max) * 78) : 2}%` }}
              />
              {dense ? (
                // Dense charts: label one bar a week and let the label spill past its thin column.
                <span className="h-4 whitespace-nowrap text-[11px] text-muted-foreground">
                  {i % 7 === 0 ? bar.label : ""}
                </span>
              ) : (
                <span className="truncate text-[11px] text-muted-foreground">{bar.label}</span>
              )}
            </div>
          ))}
        </div>
      )}
      {takeaway && <p className="mt-3 text-sm text-ink/70">{takeaway}</p>}
    </article>
  );
}
