"use client";

import { useState } from "react";
import { formatCompact } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Change pill: "+2.1%" in green, "−3 pt" in red, "—" when there's nothing to compare. */
export function ChangePill({ value, unit, className }: { value: number | null; unit: "%" | "pt"; className?: string }) {
  if (value == null) {
    return <span className={cn("rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground", className)}>new</span>;
  }
  const up = value >= 0;
  const text = `${up ? "+" : "−"}${Math.abs(value).toFixed(1).replace(/\.0$/, "")}${unit === "pt" ? " pt" : "%"}`;
  return (
    <span className={cn("rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums", up ? "bg-success-soft text-success" : "bg-destructive-soft text-destructive", className)}>
      {text}
    </span>
  );
}

const show = (v: number, kind: "count" | "pct") => (kind === "pct" ? `${(v * 100).toFixed(1)}%` : v >= 100_000 ? formatCompact(v) : Math.round(v).toLocaleString("en-IN"));

/**
 * Seven bars across the period, the latest solid violet. `relative` scales from the
 * period's low point, for slow-moving numbers like followers. Hover one for its number.
 */
export function Spark({ values, relative = false, kind, days, onHover }: { values: number[]; relative?: boolean; kind: "count" | "pct"; days: number; onHover?: (i: number | null) => void }) {
  const [at, setAt] = useState<number | null>(null);
  const max = Math.max(...values, 0);
  const min = relative ? Math.min(...values) : 0;
  const height = (v: number) => (max > min ? 18 + ((v - min) / (max - min)) * 82 : 18);
  const size = days / values.length;
  const when = (i: number) => (i === values.length - 1 ? `Last ${Math.max(1, Math.round(size))} day${Math.round(size) === 1 ? "" : "s"}` : `${Math.round((values.length - i) * size)}–${Math.round((values.length - 1 - i) * size)} days ago`);
  const set = (i: number | null) => { setAt(i); onHover?.(i); };
  return (
    <span className="relative flex h-9 shrink-0 items-end gap-[3px] 2xl:gap-1" onMouseLeave={() => set(null)}>
      {values.map((v, i) => (
        <span key={i} tabIndex={0} aria-label={`${when(i)}: ${show(v, kind)}`} onMouseEnter={() => set(i)} onFocus={() => set(i)} onBlur={() => set(null)} className="flex h-full w-[7px] items-end 2xl:w-[9px] outline-none">
          <span className={cn("w-full rounded-sm transition-colors", i === at || (at == null && i === values.length - 1) ? "bg-violet" : "bg-violet-soft")} style={{ height: `${height(v)}%` }} />
        </span>
      ))}
      {at != null && (
        <span role="status" className="pointer-events-none absolute -top-11 right-0 z-10 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white shadow-lg">
          <span className="text-white/60">{when(at)}</span> <span className="font-semibold tabular-nums">{show(values[at], kind)}</span>
        </span>
      )}
    </span>
  );
}

export function KpiCard({
  label, value, change, unit, spark, sparkRelative, sparkKind = "count", days, footnote,
}: {
  label: string;
  value: string;
  change: number | null;
  unit: "%" | "pt";
  spark: number[];
  sparkRelative?: boolean;
  sparkKind?: "count" | "pct";
  days: number;
  footnote: string;
}) {
  return (
    <article className="surface flex flex-col p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[15px] text-ink/80">{label}</h3>
        <ChangePill value={change} unit={unit} />
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <p className="min-w-0 text-[26px] font-bold leading-none tracking-tight text-ink tabular-nums 2xl:text-[32px]">{value}</p>
        <Spark values={spark} relative={sparkRelative} kind={sparkKind} days={days} />
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{footnote}</p>
    </article>
  );
}
