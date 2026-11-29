"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Mic, Plus } from "lucide-react";
import { toast } from "sonner";
import { applyCalendar, proposeCalendar } from "@/actions/calendar";
import { Rise } from "@/components/motion/rise";
import { type Applied, AppliedCard, type Proposal, ProposalCard } from "@/components/deals/proposal-card";
import { startVoice, useRegisterVoiceTarget } from "@/components/voice/voice-target";
import { dayLong, dayNumber, monthGrid, monthKey, monthName, shiftMonth, weekDays } from "@/lib/calendar/dates";
import type { CalItem, CalKind, CalOp, EventFields } from "@/lib/calendar/types";
import { plusDays } from "@/lib/deals/money";
import { cn } from "@/lib/utils";
import { MobileMenuButton } from "@/components/mobile/menu-sheet";
import { DayChip, Dots, EmptyDay, EventRow, LegendChip } from "./parts";
import { EventSheet } from "./event-sheet";

const rangeLabel = (w: string[]) => `${dayNumber(w[0])} ${monthName(w[0]).slice(0, 3)} – ${dayNumber(w[6])} ${monthName(w[6]).slice(0, 3)}`;

export type CalView = "week" | "month" | "list";
const VIEWS: { id: CalView; label: string }[] = [{ id: "week", label: "Week" }, { id: "month", label: "Month" }, { id: "list", label: "List" }];
const KINDS: CalKind[] = ["post", "deal", "shoot"];
const YES = /^(haan|han|ha|yes|yep|ok|okay|theek hai|thik hai|sahi hai|kar do|save|apply|done)\b/i;
const NO = /^(nahi|nahin|no|cancel|discard|rehne do|mat karo|galat)\b/i;

function CalendarVoice({ busy, onSubmit }: { busy: boolean; onSubmit: (t: string) => void }) {
  useRegisterVoiceTarget({
    placeholder: "Tell Goonj what's planned",
    typePlaceholder: "e.g. Thursday 7:30 pm Goa reel shoot",
    suggestions: [],
    busy,
    busyText: "Reading what you said…",
    onSubmit,
  });
  return null;
}

export function CalendarView({ items, today, initialView, initialDay, range }: { items: CalItem[]; today: string; initialView: CalView; initialDay: string; range: { from: string; to: string } }) {
  const router = useRouter();
  const [view, setView] = useState<CalView>(initialView);
  const [day, setDay] = useState(initialDay);
  const [hidden, setHidden] = useState<CalKind[]>([]);
  const [sheet, setSheet] = useState<{ editing: { id: string; fields: EventFields } | null; day: string; n: number } | null>(null);
  const [proposal, setProposal] = useState<(Proposal & { ops: CalOp[] }) | null>(null);
  const [applied, setApplied] = useState<(Applied & { undo: CalOp[] }) | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const visible = useMemo(() => items.filter((i) => !hidden.includes(i.kind)), [items, hidden]);
  const byDay = useMemo(() => { const m = new Map<string, CalItem[]>(); for (const i of visible) m.set(i.day, [...(m.get(i.day) ?? []), i]); return m; }, [visible]);
  const of = (d: string) => byDay.get(d) ?? [];

  // Moving around inside what is already loaded is instant; going beyond it asks the server for more.
  const go = (patch: { view?: CalView; day?: string }) => {
    const v = patch.view ?? view, d = patch.day ?? day;
    setView(v); setDay(d);
    const url = `/calendar?view=${v}&day=${d}`;
    if (d < range.from || d > range.to) router.replace(url, { scroll: false });
    else window.history.replaceState(null, "", url);
  };
  // If the page is asked for a different view or day (say, a month past what was loaded), follow it.
  const [seen, setSeen] = useState({ initialView, initialDay });
  if (seen.initialView !== initialView || seen.initialDay !== initialDay) {
    setSeen({ initialView, initialDay });
    setView(initialView);
    setDay(initialDay);
  }
  const seq = useRef(0);

  const month = monthKey(day);
  const inMonth = items.filter((i) => i.day.startsWith(month));
  const posts = inMonth.filter((i) => i.kind === "post").length;
  const dealDates = inMonth.filter((i) => i.kind === "deal").length;
  const subtitle = inMonth.length === 0 ? "Nothing planned yet" : `${posts} post${posts === 1 ? "" : "s"} · ${dealDates} deal date${dealDates === 1 ? "" : "s"}`;
  const step = () => (view === "month" ? shiftMonth(day, 1) : plusDays(day, 7));
  const back = () => (view === "month" ? shiftMonth(day, -1) : plusDays(day, -7));

  const open = (d = day) => setSheet({ editing: null, day: d, n: ++seq.current });
  const edit = (i: CalItem) => i.event && setSheet({ editing: { id: i.id, fields: i.event }, day: i.day, n: ++seq.current });

  const apply = async () => {
    if (!proposal) return;
    setBusy("apply");
    const r = await applyCalendar(proposal.ops);
    setBusy(null);
    if (!r.ok) return setNote(r.error);
    const first = proposal.ops[0];
    setProposal(null);
    setApplied({ id: "cal", lines: r.lines, warnings: [], undo: r.undo });
    const to = first.type === "add" ? first.fields.day : first.type === "move" ? first.to.day : null;
    if (to) go({ day: to });
    router.refresh();
  };
  const undo = async () => {
    if (!applied) return;
    setBusy("undo");
    const r = await applyCalendar(applied.undo);
    setBusy(null);
    if (r.ok) { setApplied(null); toast.success("Undone: everything is back as it was"); router.refresh(); } else setNote(r.error);
  };
  const speak = async (text: string) => {
    const t = text.trim();
    if (proposal && t.split(/\s+/).length <= 4) {
      if (YES.test(t)) return void apply();
      if (NO.test(t)) return void setProposal(null);
    }
    setBusy("voice"); setApplied(null); setNote(null);
    const r = await proposeCalendar(text);
    setBusy(null);
    if (!r.ok) return setNote(r.error);
    if (r.proposal.ops.length === 0) return setNote(r.proposal.clarify ?? "I couldn't find a calendar change in that.");
    setProposal({ id: "cal", lines: r.proposal.lines, clarify: r.proposal.clarify ?? null, said: text, ops: r.proposal.ops });
  };

  const dayList = (d: string) => {
    const list = of(d);
    return list.length === 0 ? <EmptyDay day={d} onAdd={() => open(d)} /> : <ul className="space-y-2.5">{list.map((i) => <EventRow key={i.id} item={i} onOpen={edit} />)}</ul>;
  };

  const upcoming = useMemo(() => { const m = new Map<string, CalItem[]>(); for (const i of visible) if (i.day >= today && i.day <= plusDays(today, 60)) m.set(i.day, [...(m.get(i.day) ?? []), i]); return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)); }, [visible, today]);

  return (
    <div className="mx-auto max-w-[1200px]">
      <CalendarVoice busy={busy === "voice"} onSubmit={(t) => void speak(t)} />
      <header className="flex items-start gap-3 pt-1">
        <MobileMenuButton className="lg:hidden" size="size-11" />
        <div className="min-w-0 flex-1">
          <h1 className="text-[30px] font-bold leading-tight tracking-tight text-ink">{monthName(day)}{day.slice(0, 4) !== today.slice(0, 4) && <span className="text-muted-foreground"> {day.slice(0, 4)}</span>}</h1>
          <p className="text-[15px] text-muted-foreground" aria-live="polite">{subtitle}</p>
        </div>
        <button onClick={() => open()} aria-label="Add to calendar" className="grid size-12 place-items-center rounded-2xl bg-ink text-white shadow-sm active:scale-95"><Plus className="size-5" /></button>
      </header>

      <div role="tablist" aria-label="Calendar view" className="mt-4 grid grid-cols-3 rounded-2xl bg-[#e9eaee] p-1 lg:max-w-sm">
        {VIEWS.map((v) => (
          <button key={v.id} role="tab" aria-selected={view === v.id} onClick={() => go({ view: v.id, ...(v.id === "week" || v.id === "month" ? { day: view === "list" ? today : day } : {}) })} className={cn("rounded-xl py-2.5 text-[15px] font-semibold transition-all", view === v.id ? "bg-white text-ink shadow-sm" : "text-muted-foreground")}>{v.label}</button>
        ))}
      </div>

      {view !== "list" && (
        <div className="mt-3 flex items-center gap-2">
          <p className="flex-1 text-[15px] font-semibold text-ink/80" aria-live="polite">{view === "month" ? `${monthName(day)} ${day.slice(0, 4)}` : `${rangeLabel(weekDays(day))}`}</p>
          {day !== today && <button onClick={() => go({ day: today })} className="rounded-full border border-border bg-white px-3.5 py-2 text-sm font-semibold text-ink">Today</button>}
          <button onClick={() => go({ day: back() })} aria-label={view === "month" ? "Previous month" : "Previous week"} className="grid size-10 place-items-center rounded-full border border-border bg-white"><ChevronLeft className="size-5" /></button>
          <button onClick={() => go({ day: step() })} aria-label={view === "month" ? "Next month" : "Next week"} className="grid size-10 place-items-center rounded-full border border-border bg-white"><ChevronRight className="size-5" /></button>
        </div>
      )}

      <div className="mt-3 space-y-3">
        {proposal && <ProposalCard proposal={proposal} busy={busy === "apply"} onApply={() => void apply()} onDiscard={() => setProposal(null)} />}
        {applied && <AppliedCard applied={applied} busy={busy === "undo"} onUndo={() => void undo()} onDismiss={() => setApplied(null)} />}
        {(note || busy === "voice") && <p role="status" aria-live="polite" className="rounded-xl bg-ink px-4 py-3 text-sm text-white">{busy === "voice" ? "Reading what you said…" : <>{note} <button className="ml-2 underline" onClick={() => setNote(null)}>Dismiss</button></>}</p>}
      </div>

      {view === "list" ? (
        <section aria-label="Coming up" className="mt-5 max-w-3xl">
          {upcoming.length === 0 ? (
            <div className="surface flex flex-col items-center px-6 py-12 text-center">
              <p className="font-semibold text-ink">Nothing coming up</p>
              <p className="mt-1 max-w-xs text-sm leading-relaxed text-muted-foreground">Plan a post or a shoot, or let your deal deadlines fill this in. Try saying “Thursday 7:30 pm Goa reel shoot”.</p>
              <button onClick={() => open(today)} className="mt-4 rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white">Add something</button>
            </div>
          ) : (
            <div className="space-y-6">
              {upcoming.map(([d, list], i) => (
                <Rise key={d} index={i}>
                  <h2 className="mb-2.5 text-[15px] font-semibold text-ink/80">{d === today ? "Today · " : ""}{dayLong(d)}</h2>
                  <ul className="space-y-2.5">{list.map((it) => <EventRow key={it.id} item={it} onOpen={edit} />)}</ul>
                </Rise>
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="mt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-8">
          <div>
            {view === "week" ? (
              <div className="grid grid-cols-7 gap-1.5 sm:gap-2" role="group" aria-label="Week">
                {weekDays(day).map((d) => <DayChip key={d} day={d} items={of(d)} selected={d === day} today={d === today} onPick={() => go({ day: d })} />)}
              </div>
            ) : (
              <div role="grid" aria-label={`${monthName(day)} month`} className="surface p-2.5 sm:p-3">
                <div className="grid grid-cols-7 pb-1 text-center text-xs font-semibold text-muted-foreground">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((n) => <span key={n}>{n}</span>)}</div>
                <div className="grid grid-cols-7 gap-1">
                  {monthGrid(day).flat().map((d) => {
                    const list = of(d), sel = d === day, out = monthKey(d) !== month;
                    return (
                      <button key={d} type="button" onClick={() => go({ day: d })} aria-pressed={sel} aria-label={`${dayLong(d)}${list.length ? `, ${list.length} item${list.length === 1 ? "" : "s"}` : ""}`}
                        className={cn("flex min-h-[52px] flex-col items-center gap-1.5 rounded-xl px-1 py-1.5 text-[15px] font-semibold transition-colors lg:min-h-[88px] lg:items-stretch lg:gap-1 lg:px-2", sel ? "bg-ink text-white" : "text-ink hover:bg-accent", out && !sel && "text-muted-foreground/45", d === today && !sel && "ring-2 ring-ink/70")}>
                        <span className="lg:text-left">{dayNumber(d)}</span>
                        <span className="lg:hidden"><Dots items={list} on={sel} /></span>
                        <span className="hidden flex-col gap-0.5 lg:flex">{list.slice(0, 2).map((it) => <span key={it.id} className={cn("truncate rounded px-1 py-0.5 text-left text-[11px] font-medium", sel ? "bg-white/20 text-white" : "bg-muted text-ink")}>{it.title}</span>)}{list.length > 2 && <span className={cn("px-1 text-left text-[11px]", sel ? "text-white/70" : "text-muted-foreground")}>+{list.length - 2} more</span>}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="mt-3.5 flex flex-wrap gap-2" role="group" aria-label="Show on calendar">
              {KINDS.map((k) => <LegendChip key={k} kind={k} on={!hidden.includes(k)} onToggle={() => setHidden((h) => (h.includes(k) ? h.filter((x) => x !== k) : [...h, k]))} />)}
            </div>
            <button onClick={() => startVoice()} className="mt-5 hidden w-full items-center gap-3 rounded-2xl bg-ink px-5 py-4 text-left text-[15px] text-white lg:flex"><Mic className="size-5 shrink-0 text-lime" /><span>“Move Friday’s reel to Saturday morning” — just say it.</span></button>
          </div>

          <section aria-label={dayLong(day)} className="mt-5 lg:mt-0">
            <h2 className="mb-3 text-[16px] font-semibold text-ink/80">{dayLong(day)}</h2>
            <Rise key={day}>{dayList(day)}</Rise>
            <button onClick={() => startVoice()} className="mt-5 flex w-full items-center gap-3 rounded-2xl bg-ink px-5 py-4 text-left text-[15px] text-white lg:hidden"><Mic className="size-5 shrink-0 text-lime" /><span>“Move Friday’s reel to Saturday morning” — just say it.</span></button>
          </section>
        </div>
      )}

      {sheet && <EventSheet key={sheet.n} open onClose={() => setSheet(null)} day={sheet.day} editing={sheet.editing} />}
    </div>
  );
}
