"use client";

import { useState } from "react";
import { formatCompact } from "@/lib/format";
import { cn } from "@/lib/utils";

export type Slice = { label: string; value: number; color: string };

/**
 * A donut with a figure in the middle. Hover or focus a slice (or its legend entry) and the
 * middle shows that slice's share. Pure SVG, no library.
 */
export function Donut({ slices, center, size = 132, label, legend = false }: { slices: Slice[]; center: string; size?: number; label: string; legend?: boolean }) {
  const [at, setAt] = useState<string | null>(null);
  const total = slices.reduce((s, x) => s + x.value, 0);
  const r = 46;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const live = slices.find((s) => s.label === at);
  const share = live && total > 0 ? Math.round((live.value / total) * 100) : null;
  return (
    <div className="flex flex-col items-center gap-2">
      <svg viewBox="0 0 120 120" width={size} height={size} role="group" aria-label={label} onMouseLeave={() => setAt(null)}>
        <circle cx="60" cy="60" r={r} fill="none" stroke="#eceef2" strokeWidth="16" />
        {total > 0 && slices.filter((s) => s.value > 0).map((s) => {
          const len = (s.value / total) * c;
          const dash = `${Math.max(len - 1.5, 0.5)} ${c - len + 1.5}`;
          const on = at === s.label;
          const node = (
            <circle
              key={s.label}
              cx="60" cy="60" r={r} fill="none" stroke={s.color}
              strokeWidth={on ? 20 : 16}
              strokeDasharray={dash} strokeDashoffset={-offset}
              transform="rotate(-90 60 60)"
              opacity={at && !on ? 0.35 : 1}
              tabIndex={0}
              aria-label={`${s.label}: ${s.value} (${Math.round((s.value / total) * 100)}%)`}
              onMouseEnter={() => setAt(s.label)} onFocus={() => setAt(s.label)} onBlur={() => setAt(null)}
              style={{ transition: "stroke-width 120ms, opacity 120ms", outline: "none", cursor: "pointer" }}
            />
          );
          offset += len;
          return node;
        })}
        <text x="60" y={share != null ? 60 : 66} textAnchor="middle" fontSize={share != null ? 18 : 20} fontWeight="700" fill="#0b0b0f">{share != null ? `${share}%` : center}</text>
        {live && <text x="60" y="76" textAnchor="middle" fontSize="9" fill="#6b6f7b">{live.label}</text>}
      </svg>
      {legend && <ul className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-muted-foreground" onMouseLeave={() => setAt(null)}>
        {slices.filter((s) => s.value > 0).map((s) => (
          <li key={s.label}>
            <button type="button" onMouseEnter={() => setAt(s.label)} onFocus={() => setAt(s.label)} onBlur={() => setAt(null)} className={cn("inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 outline-none transition-colors", at === s.label ? "bg-muted text-ink" : "hover:bg-muted")}>
              <span className="size-2 rounded-full" style={{ backgroundColor: s.color }} />{s.label} <span className="tabular-nums text-ink">{s.value}</span>
            </button>
          </li>
        ))}
      </ul>}
    </div>
  );
}

/** Two bars on one scale: theirs and yours. Hover for the gap between them. */
export function PairBar({ label, theirs, yours, theirsText, yoursText, lowerIsBetter, unit }: { label: string; theirs: number | null; yours: number | null; theirsText: string; yoursText: string; lowerIsBetter?: boolean; unit?: string }) {
  const [on, setOn] = useState<"theirs" | "yours" | null>(null);
  const max = Math.max(theirs ?? 0, yours ?? 0, 0.0001);
  const better = theirs != null && yours != null && theirs !== yours ? (lowerIsBetter ? theirs < yours : theirs > yours) : null;
  const gap = theirs != null && yours != null && theirs > 0 && yours > 0 && theirs !== yours ? (theirs > yours ? theirs / yours : yours / theirs) : null;
  return (
    <div onMouseLeave={() => setOn(null)}>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold tabular-nums text-ink">{theirsText}{unit} <span className="font-normal text-muted-foreground">· you {yours != null ? yoursText + (unit ?? "") : "—"}</span></span>
      </div>
      <div className="mt-1.5 space-y-1">
        {([["theirs", "Them", theirs, theirsText, better === false ? "bg-[#c9c3ee]" : "bg-violet"], ["yours", "You", yours, yoursText, "bg-[#b9bcc6]"]] as const).map(([k, who, v, text, color]) => (
          <button
            key={k} type="button"
            onMouseEnter={() => setOn(k)} onFocus={() => setOn(k)} onBlur={() => setOn(null)}
            aria-label={`${who}: ${v != null ? text + (unit ?? "") : "not read"}`}
            className="group relative block h-2.5 w-full rounded-full bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ink"
          >
            <span className={cn("block h-full rounded-full transition-all", color, on === k && "brightness-90")} style={{ width: `${((v ?? 0) / max) * 100}%`, transform: on === k ? "scaleY(1.35)" : undefined }} />
            {on === k && (
              <span role="status" className="pointer-events-none absolute -top-8 z-10 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1 text-xs text-white shadow-lg" style={{ left: `clamp(0%, ${((v ?? 0) / max) * 100}%, 75%)`, transform: "translateX(-50%)" }}>
                {who} {v != null ? text + (unit ?? "") : "not read"}
                {gap != null && k === "theirs" && <span className="text-white/60"> · {gap.toFixed(1).replace(/\.0$/, "")}× {theirs! > yours! ? "yours" : "lower"}</span>}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Their recent reels as bars, this one highlighted, with their usual as a line. Hover a bar for its numbers. */
export function ReelBars({ bars, usual, activeCode, height = 120 }: { bars: { code: string; views: number; title: string }[]; usual: number | null; activeCode: string | null; height?: number }) {
  const [at, setAt] = useState<number | null>(null);
  const max = Math.max(...bars.map((b) => b.views), usual ?? 0, 1);
  const h = at != null ? bars[at] : null;
  return (
    <div className="relative" style={{ height }} role="group" aria-label="Views of their recent reels, oldest to newest" onMouseLeave={() => setAt(null)}>
      {usual != null && <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-orange" style={{ bottom: `${(usual / max) * 100}%` }}><span className="absolute -top-5 right-0 rounded bg-orange-soft px-1.5 text-[11px] font-medium text-[#b4600f]">their usual {formatCompact(usual)}</span></div>}
      <div className="flex h-full items-end gap-1.5">
        {bars.map((b, i) => (
          <button
            key={b.code} type="button"
            onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)}
            aria-label={`${b.title}: ${b.views.toLocaleString("en-IN")} views`}
            className={cn("flex-1 rounded-t-md outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ink", at === i ? "bg-violet" : b.code === activeCode ? "bg-violet" : "bg-[#d9d4f4]", at != null && at !== i && b.code === activeCode && "bg-violet/60")}
            style={{ height: `${Math.max((b.views / max) * 100, 3)}%` }}
          />
        ))}
      </div>
      {h && at != null && (
        <div role="status" className="pointer-events-none absolute -top-2 z-10 w-52 -translate-y-full rounded-xl bg-ink px-3 py-2 text-xs text-white shadow-xl" style={{ left: `clamp(0px, calc(${((at + 0.5) / bars.length) * 100}% - 6.5rem), calc(100% - 13rem))` }}>
          <p className="line-clamp-2 font-semibold">{h.title}</p>
          <p className="mt-1 flex justify-between"><span className="text-white/60">Views</span><span className="tabular-nums">{h.views.toLocaleString("en-IN")}</span></p>
          {usual != null && usual > 0 && <p className="flex justify-between"><span className="text-white/60">vs their usual</span><span className="tabular-nums">{(h.views / usual).toFixed(1).replace(/\.0$/, "")}×</span></p>}
          {h.code === activeCode && <p className="text-lime">This reel</p>}
        </div>
      )}
    </div>
  );
}

export function Meter({ value, max, color = "bg-violet" }: { value: number; max: number; color?: string }) {
  return <div className="h-2 flex-1 rounded-full bg-muted" aria-hidden><div className={cn("h-full rounded-full", color)} style={{ width: `${Math.min(100, max > 0 ? (value / max) * 100 : 0)}%` }} /></div>;
}
