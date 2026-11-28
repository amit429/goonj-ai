import { Info } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReportData, Stage } from "@/lib/linklab/types";

export const IST_DATE = (iso: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(new Date(iso));
export const IST_DATETIME = (iso: string) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(iso));

export function Card({ title, children, className, aside }: { title?: string; children: React.ReactNode; className?: string; aside?: React.ReactNode }) {
  return (
    <section className={cn("surface p-5", className)}>
      {(title || aside) && <div className="mb-3 flex items-baseline justify-between gap-2">{title && <h3 className="font-semibold text-ink">{title}</h3>}{aside && <span className="text-xs text-muted-foreground">{aside}</span>}</div>}
      {children}
    </section>
  );
}

/** Says what is missing and why, instead of leaving a hole. */
export function Missing({ report, stage, what }: { report: ReportData; stage: Stage; what: string }) {
  const note = report.stages[stage]?.note;
  return (
    <p className="flex items-start gap-2 rounded-xl bg-muted/70 p-3 text-sm text-muted-foreground">
      <Info className="mt-0.5 size-4 shrink-0" />
      <span><span className="font-medium text-ink">{what} not available.</span> {note ?? "It wasn't read for this link."}</span>
    </p>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "good" | "bad" }) {
  return (
    <div className="rounded-xl bg-muted/70 px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-0.5 text-xl font-bold tabular-nums text-ink", tone === "good" && "text-[#2f7d32]", tone === "bad" && "text-destructive")}>{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

export const SampleNote = ({ show }: { show: boolean }) =>
  show ? <p className="rounded-lg bg-orange-soft px-3 py-2 text-xs font-medium text-[#b4600f]">Sample data: this read is illustrative. Paste a live link, with the HikerAPI and Gemini keys set, to read a real reel.</p> : null;
