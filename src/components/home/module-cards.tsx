import Link from "next/link";
import { CalendarDays, Lightbulb, Mic, Radar } from "lucide-react";
import { IDEA_STATUSES, type IdeaStatus, STATUS_LABELS } from "@/lib/ideas/types";

/**
 * Home cards for modules still being built. They keep the design's layout
 * and use the UI kit's empty states, telling the user what to say to fill them.
 */

function Hint({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg bg-lime px-3 py-1.5 text-sm font-semibold text-ink">
      <Mic className="size-3.5" />
      {children}
    </span>
  );
}

export function TrackersCard() {
  return (
    <article className="surface flex flex-col p-5">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-ink">Trackers</h3>
        <span className="text-sm text-muted-foreground">0</span>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 py-6 text-center">
        <span className="grid size-12 place-items-center rounded-xl bg-muted text-ink">
          <Radar className="size-5" />
        </span>
        <p className="font-semibold text-ink">No trackers yet</p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Say &ldquo;keep an eye on…&rdquo; anywhere and Goonj will check it every week.
        </p>
        <Hint>Try &ldquo;track my save rate&rdquo;</Hint>
      </div>
    </article>
  );
}

export function IdeasPipelineCard({ counts, next }: { counts: Record<IdeaStatus, number>; next: { id: string; title: string } | null }) {
  const total = IDEA_STATUSES.reduce((n, s) => n + counts[s], 0);
  return (
    <article className="surface flex flex-col p-5">
      <div className="flex items-baseline justify-between">
        <h3 className="font-semibold text-ink">Ideas pipeline</h3>
        {total > 0 && <Link href="/ideas" className="text-sm font-medium text-violet hover:underline">Open board</Link>}
      </div>
      <div className="mt-4 grid grid-cols-4 gap-2">
        {IDEA_STATUSES.map((s) => (
          <Link key={s} href="/ideas" className="rounded-xl bg-muted px-3 py-2.5 hover:bg-accent">
            <p className="text-xs text-muted-foreground">{STATUS_LABELS[s]}</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-ink">{counts[s]}</p>
          </Link>
        ))}
      </div>
      {next ? (
        <Link href={`/ideas/${next.id}`} className="mt-4 flex flex-1 items-start gap-3 rounded-xl bg-lime-soft p-4 hover:bg-lime-soft/70">
          <Lightbulb className="mt-0.5 size-5 shrink-0 text-[#3f5a00]" />
          <p className="text-sm leading-relaxed text-ink"><span className="font-semibold">Ready to shoot:</span> {next.title}</p>
        </Link>
      ) : (
        <div className="mt-4 flex flex-1 items-start gap-3 rounded-xl border border-dashed border-border p-4">
          <Lightbulb className="mt-0.5 size-5 shrink-0 text-violet" />
          <p className="text-sm leading-relaxed text-muted-foreground">
            {total > 0 ? "Nothing is marked Ready yet. Open an idea and write its script." : <>Ideas from your brain dumps and brainstorms land here. Try &ldquo;Okay random thoughts for December content…&rdquo;</>}
          </p>
        </div>
      )}
    </article>
  );
}

export function UpNextCard() {
  return (
    <article className="surface flex flex-col p-5">
      <h3 className="font-semibold text-ink">Up next</h3>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 py-6 text-center">
        <span className="grid size-12 place-items-center rounded-xl bg-muted text-ink">
          <CalendarDays className="size-5" />
        </span>
        <p className="font-semibold text-ink">Nothing scheduled</p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Posts, shoots and deal dates show up here. Say &ldquo;Thursday raat 8:30 ka slot block karo&rdquo;.
        </p>
      </div>
    </article>
  );
}

export function BrandDealsCard() {
  return (
    <article className="flex flex-col rounded-2xl bg-ink p-5 text-white">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Brand deals</h3>
        <span className="text-sm font-medium text-lime">Pipeline</span>
      </div>
      <p className="mt-4 text-sm text-white/60">Confirmed this month</p>
      <p className="mt-1 text-[32px] font-bold leading-none">₹0</p>
      <div className="mt-4 h-2 rounded-full bg-white/10" />
      <p className="mt-auto pt-5 text-sm leading-relaxed text-white/70">
        Say what happened with a brand — &ldquo;boAt ne 60K offer kiya, 1 reel 2 stories&rdquo; — and Goonj files it,
        dates it and reminds you.
      </p>
    </article>
  );
}
