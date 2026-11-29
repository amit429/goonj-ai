"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { formatRatio } from "@/lib/format";
import { HEAT_BLOCK_LABELS, type HeatCell } from "@/lib/insights/home-stats";

const cell0 = (d: number, b: number, c: HeatCell) =>
  c.ratio == null ? `${DAYS[d]} ${HEAT_BLOCK_LABELS[b]}: no reels` : `${DAYS[d]} ${HEAT_BLOCK_LABELS[b]}: ${formatRatio(c.ratio)} your usual (${c.reels} reel${c.reels === 1 ? "" : "s"})`;
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const BLOCK_RANGE = ["6–9 am", "9 am–12", "12–3 pm", "3–6 pm", "6–9 pm", "9 pm–6 am"];

/** Violet scale by views-vs-usual; empty cells stay grey. */
function cellStyle(cell: HeatCell): React.CSSProperties {
  if (cell.ratio == null) return { backgroundColor: "var(--muted)" };
  const strength = Math.max(0.12, Math.min(1, cell.ratio / 2.2));
  return { backgroundColor: `color-mix(in oklab, var(--violet) ${Math.round(strength * 100)}%, white)` };
}

export function BestTimeCard({
  heatmap,
  bestWindow,
  days,
}: {
  heatmap: HeatCell[][];
  bestWindow: { label: string; lift: number; posts: number } | null;
  days: number;
}) {
  const [at, setAt] = useState<[number, number] | null>(null);
  const cell = at ? heatmap[at[0]][at[1]] : null;
  return (
    <article className="surface flex flex-col p-5">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-ink">Best time to post</h3>
        <span className="text-xs text-muted-foreground">IST · last {days} days</span>
      </div>

      <div className="mt-4 grid grid-cols-[2.25rem_repeat(6,minmax(0,1fr))] gap-1.5 text-[11px] text-muted-foreground" onMouseLeave={() => setAt(null)}>
        {heatmap.map((row, d) => (
          <div key={DAYS[d]} className="contents">
            <span className="self-center">{DAYS[d]}</span>
            {row.map((cell, b) => (
              <button
                key={b}
                type="button"
                onMouseEnter={() => setAt([d, b])}
                onFocus={() => setAt([d, b])}
                onBlur={() => setAt(null)}
                aria-label={cell0(d, b, row[b])}
                className={cn("h-6 rounded-md outline-none transition-transform focus-visible:ring-2 focus-visible:ring-ink xl:h-7", at && at[0] === d && at[1] === b && "scale-110 ring-2 ring-ink")}
                style={cellStyle(row[b])}
              />
            ))}
          </div>
        ))}
        <span />
        {HEAT_BLOCK_LABELS.map((label) => (
          <span key={label} className="text-center">
            {label}
          </span>
        ))}
      </div>

      <p role="status" className="mt-3 min-h-10 rounded-lg bg-muted/60 px-3 py-2 text-sm text-ink">
        {at && cell ? (
          cell.ratio == null ? <>{DAYS[at[0]]}, {BLOCK_RANGE[at[1]]}: <span className="text-muted-foreground">no reels posted</span></> : <><span className="font-semibold">{DAYS[at[0]]}, {BLOCK_RANGE[at[1]]}:</span> {formatRatio(cell.ratio)} your usual views · {cell.reels} reel{cell.reels === 1 ? "" : "s"}</>
        ) : <span className="text-muted-foreground">Darker means more views than usual. Hover a block for the numbers.</span>}
      </p>

      <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-4">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">Peak window</p>
          <p className="font-semibold text-ink">{bestWindow ? bestWindow.label : "Not enough reels yet"}</p>
        </div>
        {bestWindow && (
          <div className="shrink-0 whitespace-nowrap text-right">
            <p className="text-sm text-muted-foreground">vs your usual</p>
            <p className="font-semibold text-ink">{formatRatio(bestWindow.lift)} views</p>
          </div>
        )}
      </div>
    </article>
  );
}
