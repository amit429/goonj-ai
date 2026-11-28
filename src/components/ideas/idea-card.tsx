"use client";

import Link from "next/link";
import { FileText, Gauge, MoreHorizontal, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { IDEA_STATUSES, type IdeaStatus, STATUS_LABELS } from "@/lib/ideas/types";
import { type IdeaCard as Idea, ORIGIN_LABELS } from "@/lib/ideas/view";
import { cn } from "@/lib/utils";

const CHIPS = ["bg-violet-soft text-violet", "bg-orange-soft text-[#b4600f]", "bg-sky-soft text-sky", "bg-lime-soft text-[#3f5a00]"];
/** The same pillar always gets the same colour. */
export const pillarChip = (pillar: string, all: string[]) => CHIPS[Math.max(0, all.indexOf(pillar)) % CHIPS.length];

export function IdeaCardView({
  idea, pillars, highlighted, onMove, onDelete, onDragStart,
}: {
  idea: Idea;
  pillars: string[];
  highlighted: boolean;
  onMove: (status: IdeaStatus) => void;
  onDelete: () => void;
  onDragStart: () => void;
}) {
  return (
    <article
      draggable
      onDragStart={(e) => { e.dataTransfer.setData("text/plain", idea.id); e.dataTransfer.effectAllowed = "move"; onDragStart(); }}
      data-idea={idea.id}
      className={cn("group relative cursor-grab rounded-xl border border-border bg-white p-3.5 shadow-sm transition-all active:cursor-grabbing", highlighted && "ring-2 ring-lime ring-offset-2")}
    >
      <Link href={`/ideas/${idea.id}`} className="block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <h3 className="line-clamp-3 pr-6 text-[15px] font-semibold leading-snug text-ink">{idea.title}</h3>
        {idea.hook && <p className="mt-1 line-clamp-2 text-sm italic text-muted-foreground">“{idea.hook}”</p>}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {idea.pillar && <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", pillarChip(idea.pillar, pillars))}>{idea.pillar}</span>}
          {idea.format && <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-ink">{idea.format}</span>}
        </div>
        <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {idea.effort && <span className="inline-flex items-center gap-1"><Gauge className="size-3.5" />{idea.effort}</span>}
          <span>{ORIGIN_LABELS[idea.origin] ?? "Idea"}</span>
          {idea.scriptId && <span className="inline-flex items-center gap-1 font-medium text-ink"><FileText className="size-3.5" />Script</span>}
        </p>
      </Link>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button aria-label={`Options for ${idea.title}`} className="absolute right-2 top-2 grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-ink"><MoreHorizontal className="size-4" /></button>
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
