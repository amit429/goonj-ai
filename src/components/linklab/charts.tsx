import { cn } from "@/lib/utils";

export type Slice = { label: string; value: number; color: string };

/** A donut with a figure in the middle. Pure SVG, no library. */
export function Donut({ slices, center, size = 132, label }: { slices: Slice[]; center: string; size?: number; label: string }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  const r = 46;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label={label}>
      <circle cx="60" cy="60" r={r} fill="none" stroke="#eceef2" strokeWidth="16" />
      {total > 0 && slices.filter((s) => s.value > 0).map((s) => {
        const len = (s.value / total) * c;
        const dash = `${Math.max(len - 1.5, 0.5)} ${c - len + 1.5}`;
        const node = <circle key={s.label} cx="60" cy="60" r={r} fill="none" stroke={s.color} strokeWidth="16" strokeDasharray={dash} strokeDashoffset={-offset} transform="rotate(-90 60 60)" />;
        offset += len;
        return node;
      })}
      <text x="60" y="66" textAnchor="middle" fontSize="20" fontWeight="700" fill="#0b0b0f">{center}</text>
    </svg>
  );
}

/** Two bars on one scale: theirs and yours. */
export function PairBar({ label, theirs, yours, theirsText, yoursText, lowerIsBetter, unit }: { label: string; theirs: number | null; yours: number | null; theirsText: string; yoursText: string; lowerIsBetter?: boolean; unit?: string }) {
  const max = Math.max(theirs ?? 0, yours ?? 0, 0.0001);
  const better = theirs != null && yours != null && theirs !== yours ? (lowerIsBetter ? theirs < yours : theirs > yours) : null;
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold tabular-nums text-ink">{theirsText}{unit} <span className="font-normal text-muted-foreground">· you {yours != null ? yoursText + (unit ?? "") : "—"}</span></span>
      </div>
      <div className="mt-1.5 space-y-1" aria-hidden>
        <div className="h-2 rounded-full bg-muted"><div className={cn("h-full rounded-full", better === false ? "bg-[#c9c3ee]" : "bg-violet")} style={{ width: `${((theirs ?? 0) / max) * 100}%` }} /></div>
        <div className="h-2 rounded-full bg-muted"><div className="h-full rounded-full bg-[#b9bcc6]" style={{ width: `${((yours ?? 0) / max) * 100}%` }} /></div>
      </div>
    </div>
  );
}

/** Their recent reels as bars, this one highlighted, with their usual as a line. */
export function ReelBars({ bars, usual, activeCode, height = 120 }: { bars: { code: string; views: number; title: string }[]; usual: number | null; activeCode: string | null; height?: number }) {
  const max = Math.max(...bars.map((b) => b.views), usual ?? 0, 1);
  return (
    <div className="relative" style={{ height }} role="img" aria-label="Views of their recent reels, oldest to newest">
      {usual != null && <div className="absolute inset-x-0 border-t border-dashed border-orange" style={{ bottom: `${(usual / max) * 100}%` }}><span className="absolute -top-5 right-0 rounded bg-orange-soft px-1.5 text-[11px] font-medium text-[#b4600f]">their usual</span></div>}
      <div className="flex h-full items-end gap-1.5">
        {bars.map((b) => (
          <div key={b.code} title={`${b.title}: ${b.views.toLocaleString("en-IN")} views`} className={cn("flex-1 rounded-t-md transition-colors", b.code === activeCode ? "bg-violet" : "bg-[#d9d4f4]")} style={{ height: `${Math.max((b.views / max) * 100, 3)}%` }} />
        ))}
      </div>
    </div>
  );
}

export function Meter({ value, max, color = "bg-violet" }: { value: number; max: number; color?: string }) {
  return <div className="h-2 flex-1 rounded-full bg-muted" aria-hidden><div className={cn("h-full rounded-full", color)} style={{ width: `${Math.min(100, max > 0 ? (value / max) * 100 : 0)}%` }} /></div>;
}
