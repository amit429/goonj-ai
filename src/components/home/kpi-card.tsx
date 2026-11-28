import { cn } from "@/lib/utils";

/** Change pill: "+2.1%" in green, "−3 pt" in red, "—" when there's nothing to compare. */
export function ChangePill({ value, unit, className }: { value: number | null; unit: "%" | "pt"; className?: string }) {
  if (value == null) {
    return <span className={cn("rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground", className)}>new</span>;
  }
  const up = value >= 0;
  const text = `${up ? "+" : "−"}${Math.abs(value).toFixed(1).replace(/\.0$/, "")}${unit === "pt" ? " pt" : "%"}`;
  return (
    <span
      className={cn(
        "rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums",
        up ? "bg-success-soft text-success" : "bg-destructive-soft text-destructive",
        className,
      )}
    >
      {text}
    </span>
  );
}

/**
 * Seven tiny bars; the latest is solid violet. `relative` scales from the
 * period's low point, for slow-moving numbers like followers.
 */
export function Spark({ values, relative = false }: { values: number[]; relative?: boolean }) {
  const max = Math.max(...values, 0);
  const min = relative ? Math.min(...values) : 0;
  const height = (v: number) => (max > min ? 18 + ((v - min) / (max - min)) * 82 : 18);
  return (
    <span aria-hidden className="flex h-7 items-end gap-[3px]">
      {values.map((v, i) => (
        <span
          key={i}
          className={cn("w-[5px] rounded-sm", i === values.length - 1 ? "bg-violet" : "bg-violet-soft")}
          style={{ height: `${height(v)}%` }}
        />
      ))}
    </span>
  );
}

export function KpiCard({
  label,
  value,
  change,
  unit,
  spark,
  sparkRelative,
  footnote,
}: {
  label: string;
  value: string;
  change: number | null;
  unit: "%" | "pt";
  spark: number[];
  sparkRelative?: boolean;
  footnote: string;
}) {
  return (
    <article className="surface flex flex-col p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[15px] text-ink/80">{label}</h3>
        <ChangePill value={change} unit={unit} />
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <p className="text-[32px] font-bold leading-none tracking-tight text-ink tabular-nums">{value}</p>
        <Spark values={spark} relative={sparkRelative} />
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{footnote}</p>
    </article>
  );
}
