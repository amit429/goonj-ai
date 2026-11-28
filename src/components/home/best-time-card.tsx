import { formatRatio } from "@/lib/format";
import { HEAT_BLOCK_LABELS, type HeatCell } from "@/lib/insights/home-stats";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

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
  return (
    <article className="surface flex flex-col p-5">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-ink">Best time to post</h3>
        <span className="text-xs text-muted-foreground">IST · last {days} days</span>
      </div>

      <div className="mt-4 grid grid-cols-[2.25rem_repeat(6,minmax(0,1fr))] gap-1.5 text-[11px] text-muted-foreground">
        {heatmap.map((row, d) => (
          <div key={DAYS[d]} className="contents">
            <span className="self-center">{DAYS[d]}</span>
            {row.map((cell, b) => (
              <span
                key={b}
                className="h-5 rounded-md"
                style={cellStyle(cell)}
                title={
                  cell.ratio == null
                    ? `${DAYS[d]} ${HEAT_BLOCK_LABELS[b]}: no reels`
                    : `${DAYS[d]} ${HEAT_BLOCK_LABELS[b]}: ${formatRatio(cell.ratio)} your usual (${cell.reels} reel${cell.reels === 1 ? "" : "s"})`
                }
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
