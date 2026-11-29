"use client";

import { useMemo, useState } from "react";
import { Mic, Search, X } from "lucide-react";
import { Rise } from "@/components/motion/rise";
import { startVoice } from "@/components/voice/voice-target";
import { BrandAvatar } from "@/components/deals/bits";
import { dealProgress, dueLabel, feeText, nextLine } from "@/lib/deals/display";
import type { Stats } from "@/lib/deals/stats";
import { formatInrShort } from "@/lib/deals/money";
import { COLUMNS, type ColumnId, type DealView, STEP_LABELS, type Step } from "@/lib/deals/types";
import { cn } from "@/lib/utils";

const PILL: Record<Step, string> = { lead: "bg-muted text-ink", talks: "bg-orange-soft text-[#b4600f]", confirmed: "bg-violet-soft text-violet", draft: "bg-violet-soft text-violet", live: "bg-lime-soft text-[#3f5a00]", paid: "bg-lime-soft text-[#3f5a00]", lost: "bg-destructive-soft text-destructive" };
const PILL_LABEL: Partial<Record<Step, string>> = { confirmed: "In production", draft: "In production", talks: "Negotiating" };
const TONE = { warn: "text-[#c2410c]", good: "text-success", muted: "text-muted-foreground" } as const;

/** The phone's top of the page: three numbers, as in the design. */
export function PhoneTiles({ stats, deals }: { stats: Stats; deals: DealView[] }) {
  const active = deals.filter((d) => d.step !== "paid" && d.step !== "lost").length;
  return (
    <div className="grid grid-cols-3 gap-2.5" aria-label="Summary">
      <div className="rounded-2xl bg-ink px-4 py-3.5 text-white"><p className="text-[13px] text-white/60">Active</p><p className="mt-1.5 text-[28px] font-bold leading-none tabular-nums">{active}</p></div>
      <div className="surface px-3.5 py-3.5"><p className="text-[13px] text-muted-foreground">Pipeline</p><p className="mt-1.5 text-[24px] font-bold leading-none tabular-nums text-ink">{formatInrShort(stats.openPipeline.inr)}</p></div>
      <div className="surface px-3.5 py-3.5"><p className="text-[13px] text-muted-foreground">Unpaid</p><p className="mt-1.5 text-[24px] font-bold leading-none tabular-nums text-[#c2410c]">{formatInrShort(stats.awaiting.inr)}</p></div>
    </div>
  );
}

type Filter = "all" | ColumnId | "lost";

/** The phone's deals: filter by stage, search, and a card for each deal with how far along it is. */
export function DealList({ deals, selectedId, highlight, searching, onCloseSearch, onSelect }: { deals: DealView[]; selectedId: string | null; highlight: string[]; searching: boolean; onCloseSearch: () => void; onSelect: (id: string) => void }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");

  const counted = useMemo(() => {
    const open = deals.filter((d) => d.step !== "lost");
    return {
      all: open.length,
      ...Object.fromEntries(COLUMNS.map((c) => [c.id, deals.filter((d) => (c.steps as readonly Step[]).includes(d.step)).length])),
      lost: deals.filter((d) => d.step === "lost").length,
    } as Record<Filter, number>;
  }, [deals]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return deals
      .filter((d) => (filter === "all" ? d.step !== "lost" : filter === "lost" ? d.step === "lost" : (COLUMNS.find((c) => c.id === filter)!.steps as readonly Step[]).includes(d.step)))
      .filter((d) => !needle || `${d.brand} ${d.title} ${d.scope}`.toLowerCase().includes(needle))
      // Deals still in motion first (most recently touched on top), finished ones after.
      .sort((a, b) => Number(a.step === "paid" || a.step === "lost") - Number(b.step === "paid" || b.step === "lost") || b.updatedAt.localeCompare(a.updatedAt));
  }, [deals, filter, q]);

  const chips: { id: Filter; label: string }[] = [{ id: "all", label: "All" }, ...COLUMNS.map((c) => ({ id: c.id as Filter, label: c.label })), { id: "lost", label: "Lost" }];

  return (
    <section aria-label="Your deals">
      {searching && (
        <div className="relative mb-3">
          <Search className="absolute left-3.5 top-3.5 size-4 text-muted-foreground" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search deals" placeholder="Brand, deal or what you promised…" className="h-12 w-full rounded-2xl border border-border bg-white pl-10 pr-11 text-[16px] outline-none focus:border-ink" />
          <button onClick={() => { setQ(""); onCloseSearch(); }} aria-label="Close search" className="absolute right-2 top-2 grid size-8 place-items-center rounded-full text-muted-foreground"><X className="size-4" /></button>
        </div>
      )}
      <div role="group" aria-label="Filter by stage" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {chips.filter((c) => c.id === "all" || counted[c.id] > 0).map((c) => (
          <button key={c.id} onClick={() => setFilter(c.id)} aria-pressed={filter === c.id} className={cn("shrink-0 rounded-full border px-4 py-2.5 text-[15px] font-semibold transition-colors", filter === c.id ? "border-ink bg-ink text-white" : "border-border bg-white text-ink")}>
            {c.label} {counted[c.id]}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="surface mt-4 px-6 py-10 text-center">
          <p className="font-semibold text-ink">{q ? "No deal matches that" : "Nothing in this stage"}</p>
          <p className="mt-1 text-sm text-muted-foreground">{q ? "Try a brand name or part of what you promised." : "Deals you move here by voice or by hand show up in this list."}</p>
          {(q || filter !== "all") && <button onClick={() => { setQ(""); setFilter("all"); }} className="mt-3 text-sm font-semibold text-violet">Show all deals</button>}
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {shown.map((d, i) => {
            const due = dueLabel(d);
            const pct = Math.round(dealProgress(d) * 100);
            return (
              <li key={d.id}>
                <Rise index={i}>
                  <button
                    type="button" data-phone-deal onClick={() => onSelect(d.id)} aria-label={`${d.brand}, ${STEP_LABELS[d.step]}. Open`}
                    className={cn("block w-full rounded-2xl border bg-white p-4 text-left transition-colors active:bg-accent/60", d.id === selectedId ? "border-ink" : "border-border", highlight.includes(d.id) && "ring-2 ring-lime")}
                  >
                    <span className="flex items-start gap-3.5">
                      <BrandAvatar brand={d.brand} className="size-12 rounded-xl text-[15px]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[18px] font-bold leading-tight text-ink">{d.brand}</span>
                        <span className="mt-0.5 block truncate text-[15px] text-muted-foreground">{[d.scope, d.title].filter(Boolean).join(" · ") || "No scope yet"}</span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1.5">
                        <span className="text-[18px] font-bold tabular-nums text-ink">{feeText(d)}</span>
                        <span className={cn("rounded-full px-3 py-1 text-[13px] font-semibold", PILL[d.step])}>{PILL_LABEL[d.step] ?? STEP_LABELS[d.step]}</span>
                      </span>
                    </span>
                    <span role="progressbar" aria-label="How far along" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="mt-3.5 block h-2 overflow-hidden rounded-full bg-muted">
                      <span className="block h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${pct}%` }} />
                    </span>
                    <span className="mt-2.5 flex items-center justify-between gap-3 text-[15px]">
                      <span className="truncate text-muted-foreground">{nextLine(d)}</span>
                      {due.text && <span className={cn("shrink-0 font-semibold", TONE[due.tone])}>{due.text}</span>}
                    </span>
                  </button>
                </Rise>
              </li>
            );
          })}
        </ul>
      )}

      <button onClick={() => startVoice()} className="mt-4 flex w-full items-start gap-3 rounded-2xl border-2 border-dashed border-lime bg-lime-soft/60 px-4 py-3.5 text-left text-[15px] leading-snug text-ink">
        <Mic className="mt-0.5 size-5 shrink-0 text-[#3f5a00]" />
        <span>“Nykaa replied, they&rsquo;re okay with 30K for one reel, live by 20th” → moves Nykaa to <b className="text-[#3f5a00]">Negotiating → In production</b>.</span>
      </button>
    </section>
  );
}
