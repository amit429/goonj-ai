import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** The page frame every loading screen sits in. Announces itself once for screen readers. */
export function SkeletonPage({ children, label = "Loading", className }: { children: React.ReactNode; label?: string; className?: string }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={cn("mx-auto max-w-[2200px] pb-24", className)}>
      <span className="sr-only">{label}…</span>
      {children}
    </div>
  );
}

/** Title, subtitle and, optionally, a tab strip or action buttons on the right. */
export function HeaderSk({ tabs = 0, actions = 0 }: { tabs?: number; actions?: number }) {
  return (
    <div className="flex flex-col gap-3 pb-5 pt-1 md:flex-row md:items-center md:justify-between">
      <div className="space-y-2.5">
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      {tabs > 0 && (
        <div className="flex gap-1 rounded-2xl bg-white p-1 ring-1 ring-border">
          {Array.from({ length: tabs }, (_, i) => <Skeleton key={i} className={cn("h-9 rounded-xl", i === 0 ? "w-24 bg-border" : "w-20")} />)}
        </div>
      )}
      {actions > 0 && (
        <div className="flex gap-2">
          {Array.from({ length: actions }, (_, i) => <Skeleton key={i} className="h-10 w-28 rounded-xl" />)}
        </div>
      )}
    </div>
  );
}

/** A white card with a heading and a few text lines. */
export function CardSk({ lines = 3, className, children }: { lines?: number; className?: string; children?: React.ReactNode }) {
  return (
    <div className={cn("surface p-5", className)}>
      <Skeleton className="h-5 w-32" />
      {children ?? (
        <div className="mt-4 space-y-2.5">
          {Array.from({ length: lines }, (_, i) => <Skeleton key={i} className={cn("h-3.5", i === lines - 1 ? "w-2/3" : "w-full")} />)}
        </div>
      )}
    </div>
  );
}

/** A number card: label, big figure, small note. */
export function StatSk({ className }: { className?: string }) {
  return (
    <div className={cn("surface p-5", className)}>
      <div className="flex items-center justify-between"><Skeleton className="h-4 w-24" /><Skeleton className="h-5 w-12" /></div>
      <Skeleton className="mt-4 h-8 w-28" />
      <Skeleton className="mt-3 h-3.5 w-36" />
    </div>
  );
}

/** A row of bars standing in for a chart. */
export function ChartSk({ bars = 14, className }: { bars?: number; className?: string }) {
  const heights = [38, 62, 30, 75, 48, 88, 40, 66, 52, 80, 34, 70, 58, 92, 44, 64];
  return (
    <div className={cn("flex h-48 items-end gap-1.5", className)}>
      {Array.from({ length: bars }, (_, i) => <Skeleton key={i} className="flex-1 rounded-t-md rounded-b-none" style={{ height: `${heights[i % heights.length]}%` }} />)}
    </div>
  );
}

/** A list of rows: a small avatar, two lines, and a figure at the end. */
export function RowsSk({ rows = 5, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("divide-y divide-border", className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 py-3">
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-1/2" /><Skeleton className="h-3 w-1/3" /></div>
          <Skeleton className="h-4 w-14" />
        </div>
      ))}
    </div>
  );
}

/** A kanban-style column with a few cards. */
export function ColumnSk({ cards = 3 }: { cards?: number }) {
  return (
    <div className="min-w-0 rounded-2xl bg-[#e9eaee] p-2.5">
      <div className="flex items-center justify-between px-1.5 pb-2.5 pt-1"><Skeleton className="h-4 w-20 bg-white/70" /><Skeleton className="h-5 w-8 rounded-full bg-white/70" /></div>
      <div className="space-y-2.5">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="rounded-xl bg-white p-3.5">
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="mt-2 h-3.5 w-1/2" />
            <Skeleton className="mt-4 h-5 w-24 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
