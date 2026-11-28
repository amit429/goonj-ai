"use client";

import Link from "next/link";
import { useDraggable } from "@dnd-kit/core";
import { FileText, Gauge, MoreHorizontal, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { IDEA_STATUSES, type IdeaStatus, STATUS_LABELS } from "@/lib/ideas/types";
import { type IdeaCard as Idea, ORIGIN_LABELS } from "@/lib/ideas/view";
import { cn } from "@/lib/utils";

const CHIPS = ["bg-violet-soft text-violet", "bg-orange-soft text-[#b4600f]", "bg-sky-soft text-sky", "bg-lime-soft text-[#3f5a00]"];
/** The same pillar always gets the same colour. */
export const pillarChip = (pillar: string, all: string[]) => CHIPS[Math.max(0, all.indexOf(pillar)) % CHIPS.length];

/** While a card is carried the hand stays closed wherever the pointer goes. */
export function setGrabbing(on: boolean) {
  document.body.style.cursor = on ? "grabbing" : "";
}

/** A click right after a drag must not open the card the pointer happens to land on. */
let guardUntil = 0;
export const guardClicks = () => { guardUntil = Date.now() + 250; };
const clicksGuarded = () => Date.now() < guardUntil;

/** What a card looks like: used in the column and, lifted, under the pointer while dragging. */
export function IdeaCardBody({ idea, pillars }: { idea: Idea; pillars: string[] }) {
  return (
    <>
      <h3 className="line-clamp-3 pr-6 text-[15px] font-semibold leading-snug text-ink">{idea.title}</h3>
      {idea.hook && <p className="mt-1.5 line-clamp-2 text-sm leading-snug text-muted-foreground">“{idea.hook}”</p>}
      {(idea.pillar || idea.format) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {idea.pillar && <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", pillarChip(idea.pillar, pillars))}>{idea.pillar}</span>}
          {idea.format && <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-ink">{idea.format}</span>}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border pt-2.5 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1 whitespace-nowrap">{idea.effort ? <><Gauge className="size-3.5" />{idea.effort}</> : <span>&nbsp;</span>}</span>
        <span className="flex items-center gap-2 whitespace-nowrap">
          {idea.scriptId && <span className="inline-flex items-center gap-1 font-medium text-ink"><FileText className="size-3.5" />Script</span>}
          <span>{ORIGIN_LABELS[idea.origin] ?? "Idea"}</span>
        </span>
      </div>
    </>
  );
}

export function IdeaCardView({
  idea, pillars, highlighted, onMove, onDelete,
}: {
  idea: Idea;
  pillars: string[];
  highlighted: boolean;
  onMove: (status: IdeaStatus) => void;
  onDelete: () => void;
}) {
  // The pointer sensor only starts a drag after a few pixels, so plain clicks still open the card.
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: idea.id });
  return (
    <article
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      data-idea={idea.id}
      className={cn(
        "group relative cursor-grab touch-manipulation select-none rounded-xl border border-border bg-white p-3.5 shadow-sm outline-none transition-[opacity,box-shadow,transform] duration-150 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring",
        isDragging && "opacity-30 shadow-none",
        highlighted && "ring-2 ring-lime ring-offset-2",
      )}
    >
      <Link
        href={`/ideas/${idea.id}`}
        draggable={false}
        onClick={(e) => { if (clicksGuarded()) e.preventDefault(); }}
        className="block cursor-[inherit] rounded-md outline-none"
      >
        <IdeaCardBody idea={idea} pillars={pillars} />
      </Link>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button aria-label={`Options for ${idea.title}`} onPointerDown={(e) => e.stopPropagation()} className="absolute right-2 top-2 grid size-7 cursor-pointer place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-ink"><MoreHorizontal className="size-4" /></button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuLabel>Move to</DropdownMenuLabel>
          {IDEA_STATUSES.filter((s) => s !== idea.status).map((s) => (
            <DropdownMenuItem key={s} onSelect={() => onMove(s)}>{STATUS_LABELS[s]}</DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild><Link href={`/ideas/${idea.id}`}><FileText className="size-4" />{idea.scriptId ? "Open script" : "Write script"}</Link></DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={onDelete}><Trash2 className="size-4" />Delete idea</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </article>
  );
}

/** The card as it is carried: lifted, tilted a touch, with a big soft shadow. */
export function DraggedCard({ idea, pillars }: { idea: Idea; pillars: string[] }) {
  return (
    <div className="relative rotate-[2.5deg] scale-[1.03] cursor-grabbing rounded-xl border border-ink/10 bg-white p-3.5 shadow-[0_18px_40px_-8px_rgba(11,11,15,0.35)] ring-2 ring-ink/10">
      <IdeaCardBody idea={idea} pillars={pillars} />
    </div>
  );
}
