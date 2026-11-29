"use client";

import Link from "next/link";
import { useState, useOptimistic, useTransition } from "react";
import { DndContext, DragOverlay, MouseSensor, TouchSensor, pointerWithin, rectIntersection, useDraggable, useDroppable, useSensor, useSensors, type CollisionDetection, type DragEndEvent } from "@dnd-kit/core";
import { toast } from "sonner";
import { moveDeal } from "@/actions/deals";
import { BrandAvatar } from "@/components/deals/bits";
import { guardClicks, setGrabbing } from "@/components/ideas/idea-card";
import { cardNote, feeText } from "@/lib/deals/display";
import { formatInrShort } from "@/lib/deals/money";
import type { Stats } from "@/lib/deals/stats";
import { COLUMNS, type ColumnId, type DealView, type Step, stepForColumn } from "@/lib/deals/types";
import { cn } from "@/lib/utils";

const TONE = { warn: "text-[#b4451f]", good: "text-[#2f7d32]", muted: "text-muted-foreground" } as const;

function CardBody({ d }: { d: DealView }) {
  const note = cardNote(d);
  return (
    <>
      <div className="flex items-center gap-2.5">
        <BrandAvatar brand={d.brand} className="size-8" />
        <p className="min-w-0 flex-1 truncate font-semibold text-ink">{d.brand}</p>
      </div>
      <p className="mt-2 line-clamp-1 text-sm text-muted-foreground">{d.scope || d.title || "No scope yet"}</p>
      <div className="mt-2.5 flex items-baseline justify-between gap-2 border-t border-border pt-2 text-sm">
        <span className="font-bold tabular-nums text-ink">{feeText(d)}</span>
        {note.text && <span className={cn("truncate text-xs", TONE[note.tone])}>{note.text}</span>}
      </div>
    </>
  );
}

function DealCard({ deal, selected, highlighted, onSelect }: { deal: DealView; selected: boolean; highlighted: boolean; onSelect: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: deal.id });
  return (
    <article
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      data-deal={deal.id}
      aria-label={`${deal.brand}${deal.title ? `, ${deal.title}` : ""}`}
      aria-current={selected ? "true" : undefined}
      onClick={() => onSelect()}
      onKeyDown={(e) => { if (e.key === "Enter") onSelect(); }}
      className={cn("cursor-grab touch-manipulation select-none rounded-xl border bg-white p-3 shadow-sm outline-none transition-[opacity,box-shadow] duration-150 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring", selected ? "border-ink ring-1 ring-ink" : "border-border", isDragging && "opacity-30", highlighted && "ring-2 ring-lime ring-offset-2")}
    >
      <CardBody d={deal} />
    </article>
  );
}

function Column({ id, label, dot, count, total, dragging, children }: { id: ColumnId; label: string; dot: string; count: number; total: number; dragging: boolean; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <section ref={setNodeRef} aria-label={`${label} column`} className={cn("flex h-[55dvh] min-h-0 flex-col rounded-2xl bg-[#e9eaee] p-2.5 transition-[background-color,box-shadow] duration-150 lg:h-full", isOver && "bg-[#e0e2e8] ring-2 ring-ink/25", dragging && !isOver && "ring-1 ring-dashed ring-ink/10")}>
      <div className="flex shrink-0 items-center justify-between gap-2 px-1 pb-2.5 pt-0.5">
        <h2 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-ink"><span className={cn("size-2.5 shrink-0 rounded-full", dot)} /><span className="truncate">{label}</span></h2>
        <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-xs font-semibold tabular-nums text-ink">{total > 0 ? formatInrShort(total) : count}</span>
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain pb-1 pr-0.5 [scrollbar-color:rgba(11,11,15,0.25)_transparent] [scrollbar-width:thin]">
        {children}
        {count === 0 && <p className={cn("rounded-xl border border-dashed px-3 py-8 text-center text-xs transition-colors", isOver ? "border-ink/40 bg-white/60 text-ink" : "border-ink/15 text-muted-foreground")}>{isOver ? "Drop to move here" : "Drag a deal here"}</p>}
      </div>
    </section>
  );
}

export function Pipeline({ deals, stats, selectedId, highlight, onSelect }: { deals: DealView[]; stats: Stats; selectedId: string | null; highlight: string[]; onSelect: (id: string) => void }) {
  const [, startTransition] = useTransition();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [list, optimistic] = useOptimistic(deals, (state, c: { id: string; step: Step }) => state.map((d) => (d.id === c.id ? { ...d, step: c.step } : d)));
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 5 } }), useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }));
  const collide: CollisionDetection = (args) => { const hit = pointerWithin(args); return hit.length ? hit : rectIntersection(args); };

  const move = (id: string, step: Step) => startTransition(async () => {
    optimistic({ id, step });
    const r = await moveDeal(id, step);
    if (!r.ok) toast.error(r.error);
  });
  const end = (e: DragEndEvent) => {
    setActiveId(null);
    setGrabbing(false);
    guardClicks();
    const to = e.over?.id as ColumnId | undefined;
    const d = list.find((x) => x.id === String(e.active.id));
    if (to && d && stepForColumn(to, d.step) !== d.step) move(d.id, stepForColumn(to, d.step));
  };
  const active = list.find((d) => d.id === activeId);
  const lost = list.filter((d) => d.step === "lost");

  return (
    <DndContext id="deals-board" sensors={sensors} collisionDetection={collide} onDragStart={(e) => { setActiveId(String(e.active.id)); setGrabbing(true); }} onDragEnd={end} onDragCancel={() => { setActiveId(null); setGrabbing(false); }}>
      <div className="grid gap-3 sm:grid-cols-2 lg:h-[clamp(420px,calc(100dvh-390px),980px)] lg:grid-cols-5">
        {COLUMNS.map((c) => {
          const inCol = list.filter((d) => (c.steps as Step[]).includes(d.step));
          return (
            <Column key={c.id} id={c.id} label={c.label} dot={c.dot} count={inCol.length} total={stats.byColumn[c.id]?.inr ?? inCol.reduce((s, d) => s + (d.feeInr ?? 0), 0)} dragging={activeId !== null}>
              {inCol.map((d) => <DealCard key={d.id} deal={d} selected={d.id === selectedId} highlighted={highlight.includes(d.id)} onSelect={() => onSelect(d.id)} />)}
            </Column>
          );
        })}
      </div>
      {lost.length > 0 && <p className="mt-2 text-sm text-muted-foreground">{lost.length} lost deal{lost.length === 1 ? "" : "s"} are kept out of the board. <Link href="/deals?tab=table&stage=lost" className="font-medium text-violet hover:underline">See them in the Table</Link></p>}
      <DragOverlay dropAnimation={{ duration: 200, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }}>
        {active ? <div className="rotate-[2deg] scale-[1.03] cursor-grabbing rounded-xl border border-ink/10 bg-white p-3 shadow-[0_18px_40px_-8px_rgba(11,11,15,0.35)] ring-2 ring-ink/10"><CardBody d={active} /></div> : null}
      </DragOverlay>
    </DndContext>
  );
}
