import Link from "next/link";
import { CalendarPlus, Check } from "lucide-react";
import { dayLong, dayNumber, dayShort } from "@/lib/calendar/dates";
import { type CalItem, type CalKind, KIND_LABEL } from "@/lib/calendar/types";
import { cn } from "@/lib/utils";

/** One colour per kind of thing, the same on every screen: posts violet, deals orange, shoots teal. */
export const KIND_STYLE: Record<CalKind, { dot: string; bar: string; chip: string; text: string }> = {
  post: { dot: "bg-violet", bar: "border-l-violet", chip: "bg-violet-soft text-violet", text: "text-violet" },
  deal: { dot: "bg-orange", bar: "border-l-orange", chip: "bg-orange-soft text-[#9a4a12]", text: "text-[#9a4a12]" },
  shoot: { dot: "bg-sky", bar: "border-l-sky", chip: "bg-sky-soft text-sky", text: "text-sky" },
  other: { dot: "bg-[#9aa0ae]", bar: "border-l-[#9aa0ae]", chip: "bg-muted text-ink", text: "text-muted-foreground" },
};

export function Dots({ items, on }: { items: CalItem[]; on?: boolean }) {
  const kinds = [...new Set(items.map((i) => i.kind))].slice(0, 3);
  return (
    <span className="flex h-1.5 items-center justify-center gap-[3px]" aria-hidden>
      {kinds.map((k) => <span key={k} className={cn("size-1.5 rounded-full", on ? "bg-white/90" : KIND_STYLE[k].dot)} />)}
    </span>
  );
}

/** One planned thing, a deal date or a posted reel, with its time on the left. Tapping opens it. */
export function EventRow({ item, onOpen }: { item: CalItem; onOpen: (i: CalItem) => void }) {
  const s = KIND_STYLE[item.kind];
  const card = (
    <div className={cn("rounded-2xl border border-border border-l-4 bg-white px-4 py-3.5 text-left transition-colors active:bg-accent/60", s.bar, item.done && item.source === "event" && "opacity-70")}>
      <p className="flex items-start gap-2 text-[16px] font-semibold leading-snug text-ink">
        <span className="min-w-0 flex-1">{item.title}</span>
        {item.done && <Check className="mt-1 size-4 shrink-0 text-success" aria-label="Done" />}
      </p>
      <p className="mt-0.5 text-sm text-muted-foreground">{item.subtitle}</p>
    </div>
  );
  return (
    <li className="grid grid-cols-[52px_1fr] items-start gap-3">
      <span className="pt-4 font-mono text-[13px] tabular-nums text-muted-foreground">{item.time ?? "Due"}</span>
      {item.event ? (
        <button type="button" onClick={() => onOpen(item)} className="block w-full" aria-label={`${item.title}, ${item.subtitle}. Edit`}>{card}</button>
      ) : item.href && item.external ? (
        <a href={item.href} target="_blank" rel="noreferrer" className="block">{card}</a>
      ) : item.href ? (
        <Link href={item.href} className="block">{card}</Link>
      ) : card}
    </li>
  );
}

/** A day with nothing on it: what to say, or tap. */
export function EmptyDay({ day, onAdd }: { day: string; onAdd: () => void }) {
  return (
    <div className="surface flex flex-col items-center px-6 py-9 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-muted"><CalendarPlus className="size-5 text-ink" /></span>
      <p className="mt-3 font-semibold text-ink">Nothing on {dayLong(day)}</p>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Say “Thursday 7:30 pm Goa reel shoot”, or add it yourself.</p>
      <button onClick={onAdd} className="mt-4 rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white">Add something</button>
    </div>
  );
}

export function DayChip({ day, items, selected, today, onPick }: { day: string; items: CalItem[]; selected: boolean; today: boolean; onPick: () => void }) {
  return (
    <button
      type="button" onClick={onPick} aria-pressed={selected} aria-label={`${dayLong(day)}${items.length ? `, ${items.length} item${items.length === 1 ? "" : "s"}` : ""}`}
      className={cn("flex flex-col items-center gap-1.5 rounded-2xl py-2.5 text-center transition-colors", selected ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-border active:bg-accent", today && !selected && "ring-2 ring-ink/80")}
    >
      <span className={cn("text-[13px] font-semibold", selected ? "text-white/80" : "text-muted-foreground")}>{dayShort(day)}</span>
      <span className="text-[19px] font-bold leading-none">{dayNumber(day)}</span>
      <Dots items={items} on={selected} />
    </button>
  );
}

export function LegendChip({ kind, on, onToggle }: { kind: CalKind; on: boolean; onToggle: () => void }) {
  const s = KIND_STYLE[kind];
  return (
    <button type="button" onClick={onToggle} aria-pressed={on} className={cn("inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-opacity", s.chip, !on && "opacity-40 line-through")}>
      <span className={cn("size-2 rounded-full", s.dot)} />{KIND_LABEL[kind]}
    </button>
  );
}
