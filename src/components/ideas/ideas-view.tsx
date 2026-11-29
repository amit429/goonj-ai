"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useOptimistic, useState, useTransition } from "react";
import { DndContext, DragOverlay, MouseSensor, TouchSensor, pointerWithin, rectIntersection, useDroppable, useSensor, useSensors, type CollisionDetection, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import { Loader2, Mic, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { createIdeaFromText, deleteIdea, moveIdea, runBoardCommand } from "@/actions/ideas";
import { BoardArt, HooksArt, PlansArt, ScriptsArt, TodosArt } from "@/components/ideas/ideas-art";
import { DraggedCard, IdeaCardView, guardClicks, setGrabbing } from "@/components/ideas/idea-card";
import { Empty, HooksList, PlansList, ScriptsList, TodosList } from "@/components/ideas/lists";
import { startVoice, useRegisterVoiceTarget } from "@/components/voice/voice-target";
import { IDEA_STATUSES, type IdeaStatus, STATUS_LABELS } from "@/lib/ideas/types";
import type { BoardData, IdeaCard } from "@/lib/ideas/view";
import { cn } from "@/lib/utils";

export type IdeasTab = "board" | "plans" | "todos" | "hooks" | "scripts";

/** Everything that changes with the tab: colour, words and picture. */
const TABS: { id: IdeasTab; label: string; active: string; soft: string; title: string; subtitle: string; Art: () => React.JSX.Element; examples: string[] }[] = [
  { id: "board", label: "Board", active: "bg-lime text-ink", soft: "bg-lime-soft text-[#3f5a00]", title: "Your ideas, sorted for shooting", subtitle: "Say an idea and it lands here. Move it from Idea to Scripting to Ready to Posted by voice or drag.", Art: BoardArt, examples: ["Ek idea hai: Goa mein ₹5,000 mein 3 din, har kharch ek vote", "Hostel food ka part 2 banana hai"] },
  { id: "plans", label: "Plans", active: "bg-violet text-white", soft: "bg-violet-soft text-violet", title: "Plans from your voice", subtitle: "Series and schedules you talk through in a brain dump become plans with steps you can follow.", Art: PlansArt, examples: ["Har Monday Wednesday Friday ek reel post karunga, December poora"] },
  { id: "todos", label: "To-dos", active: "bg-orange text-ink", soft: "bg-orange-soft text-[#b4600f]", title: "Little things that need doing", subtitle: "Replies, bookings and edits you mention out loud. Say “ho gaya” to tick one off.", Art: TodosArt, examples: ["Zostel ko rate card ke saath reply karna hai"] },
  { id: "hooks", label: "Saved hooks", active: "bg-sky text-white", soft: "bg-sky-soft text-sky", title: "A shelf of first lines", subtitle: "Save the hooks you like from any script, then reuse them when an idea needs a strong opening.", Art: HooksArt, examples: ["Open a script and tap the bookmark next to its hook"] },
  { id: "scripts", label: "Scripts", active: "bg-ink text-white", soft: "bg-muted text-ink", title: "Every script, in one place", subtitle: "Hook, timed beats, shot list and caption for any idea. Pick an idea and say “iska script likho”.", Art: ScriptsArt, examples: ["Hostel food wale idea ka script likho, 30 second, Hinglish mein"] },
];

const short = (s: string, n = 4) => s.split(/\s+/).slice(0, n).join(" ");

export function IdeasView({ data, tab }: { data: BoardData; tab: IdeasTab }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [ideas, optimistic] = useOptimistic(data.ideas, (state, change: { id: string; status: IdeaStatus | "removed" }) =>
    change.status === "removed" ? state.filter((i) => i.id !== change.id) : state.map((i) => (i.id === change.id ? { ...i, status: change.status as IdeaStatus } : i)),
  );
  const [pillar, setPillar] = useState<string | null>(null);
  const [effort, setEffort] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [highlight, setHighlight] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState<IdeaStatus | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  // A few pixels of movement starts a drag (so clicks still open cards); touch needs a short press so scrolling still works.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
  );
  const collide: CollisionDetection = (args) => {
    const hit = pointerWithin(args);
    return hit.length ? hit : rectIntersection(args);
  };
  const onDragStart = (e: DragStartEvent) => {
    setActiveId(String(e.active.id));
    setGrabbing(true);
  };
  const endDrag = () => {
    setActiveId(null);
    setGrabbing(false);
    guardClicks();
  };
  const onDragEnd = (e: DragEndEvent) => {
    const id = String(e.active.id);
    const to = e.over?.id as IdeaStatus | undefined;
    endDrag();
    const from = ideas.find((i) => i.id === id)?.status;
    if (to && from && to !== from) {
      move(id, to);
      setHighlight([id]);
    }
  };
  useEffect(() => {
    if (!highlight.length) return;
    const t = setTimeout(() => setHighlight([]), 4000);
    return () => clearTimeout(t);
  }, [highlight]);

  const pillars = useMemo(() => [...new Set([...data.pillars, ...ideas.map((i) => i.pillar).filter(Boolean)])], [data.pillars, ideas]);
  const shown = ideas.filter((i) => (!pillar || i.pillar === pillar) && (!effort || i.effort === effort));
  const ideaTitles = useMemo(() => Object.fromEntries(ideas.map((i) => [i.id, i.title])), [ideas]);

  // "Talk to your board": the black voice bar acts on this page.
  const first = ideas[0];
  const chips = useMemo(
    () => [first ? `${short(first.title)} ko Ready mein daalo` : "Ek naya idea hai…", pillars[0] ? `${short(pillars[0], 2)} wale ideas dikhao` : "Sab ideas dikhao", "Sabse aasan idea kaunsa hai?"],
    [first, pillars],
  );
  useRegisterVoiceTarget({
    placeholder: "Talk to your board",
    typePlaceholder: "Say or type: “Hostel food ko Ready mein daalo”…",
    suggestions: chips,
    busy,
    busyText: "Working on your board…",
    onSubmit: async (text) => {
      setBusy(true);
      setNote(null);
      const r = await runBoardCommand(text);
      setBusy(false);
      if (!r.ok) return setNote({ text: r.error, bad: true });
      setNote({ text: r.message });
      if (r.filter) setPillar(r.filter.pillar);
      if (r.highlight) setHighlight(r.highlight);
      if (r.open) return router.push(`/ideas/${r.open.ideaId}`);
    },
  });

  // The card moves at once; if the server says no, it snaps back when the transition ends.
  const move = (id: string, status: IdeaStatus) =>
    startTransition(async () => {
      optimistic({ id, status });
      const r = await moveIdea(id, status);
      if (!r.ok) toast.error(r.error);
    });
  const remove = (idea: IdeaCard) =>
    startTransition(async () => {
      optimistic({ id: idea.id, status: "removed" });
      await deleteIdea(idea.id);
      toast.success(`Deleted “${idea.title}”`);
    });
  const addIdea = async (status: IdeaStatus) => {
    const text = draft.trim();
    if (text.length < 3 || saving) return;
    setSaving(true);
    const r = await createIdeaFromText(text);
    if (r.ok && status !== "idea") await moveIdea(r.id, status);
    setSaving(false);
    if (!r.ok) return toast.error(r.error);
    setDraft(""); setAdding(null); setHighlight([r.id]); setNote({ text: `Added “${r.title}”.` });
  };

  const meta = TABS.find((t) => t.id === tab)!;
  const open = data.todos.filter((t) => !t.done).length;
  const counts: Record<IdeasTab, number> = { board: ideas.length, plans: data.plans.length, todos: open, hooks: data.hooks.length, scripts: data.scripts.length };
  const efforts = [...new Set(ideas.map((i) => i.effort).filter(Boolean))];

  return (
    <div className="mx-auto max-w-[2200px] pb-56">
      <header className="sticky top-0 z-20 -mx-2 space-y-3 bg-canvas/95 px-2 pb-4 pt-1 backdrop-blur">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink">Ideas &amp; scripts</h1>
            <p className="text-sm text-muted-foreground">From your voice notes, brainstorms and research — sorted for shooting.</p>
          </div>
          {tab === "board" && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="pillar-filter">Pillar</label>
              <select id="pillar-filter" value={pillar ?? ""} onChange={(e) => setPillar(e.target.value || null)} className="h-10 max-w-[200px] rounded-lg border border-border bg-white px-3 text-sm font-medium text-ink">
                <option value="">Pillar: All</option>
                {pillars.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <label className="sr-only" htmlFor="effort-filter">Effort</label>
              <select id="effort-filter" value={effort ?? ""} onChange={(e) => setEffort(e.target.value || null)} className="h-10 max-w-[160px] rounded-lg border border-border bg-white px-3 text-sm font-medium text-ink">
                <option value="">Effort: Any</option>
                {efforts.map((e) => <option key={e} value={e}>{e}</option>)}
              </select>
              <button onClick={() => startVoice()} className="inline-flex h-10 items-center gap-2 rounded-lg bg-ink px-4 text-sm font-semibold text-white hover:bg-ink/90"><Mic className="size-4 text-lime" />Speak an idea</button>
            </div>
          )}
        </div>
        <nav role="tablist" aria-label="Ideas sections" className="flex max-w-full gap-1 overflow-x-auto rounded-2xl bg-white p-1 ring-1 ring-border [scrollbar-width:none] sm:inline-flex [&::-webkit-scrollbar]:hidden">
          {TABS.map((t) => (
            <Link key={t.id} href={t.id === "board" ? "/ideas" : `/ideas?tab=${t.id}`} replace scroll={false} role="tab" aria-selected={tab === t.id}
              className={cn("flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all", tab === t.id ? `${t.active} shadow-sm` : "text-muted-foreground hover:bg-accent hover:text-ink")}>
              {t.label}
              <span className={cn("rounded-full px-1.5 text-xs tabular-nums", tab === t.id ? "bg-black/10" : "bg-muted")}>{counts[t.id]}</span>
              {tab === t.id && <span className="sr-only"> (selected)</span>}
            </Link>
          ))}
        </nav>
      </header>

      {(note || busy) && (
        <p role="status" aria-live="polite" className={cn("mt-3 flex items-start gap-2 rounded-xl px-4 py-3 text-sm", note?.bad ? "bg-destructive-soft text-destructive" : "bg-ink text-white")}>
          {busy ? <><Loader2 className="mt-0.5 size-4 shrink-0 animate-spin" />Working on your board…</> : <><span className="flex-1">{note!.text}</span><button aria-label="Dismiss" onClick={() => setNote(null)}><X className="size-4 opacity-70" /></button></>}
        </p>
      )}

      <div key={tab} className="mt-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
        {tab === "board" && (
          ideas.length === 0 ? (
            <Empty art={<BoardArt />} title={meta.title} body={meta.subtitle} />
          ) : (
            <DndContext id="ideas-board" sensors={sensors} collisionDetection={collide} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={endDrag}>
              <div className="grid gap-4 2xl:grid-cols-[1fr_360px]">
                <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:h-[clamp(480px,calc(100dvh-250px),1100px)] lg:grid-cols-4 max-sm:[&>*]:w-[86%] max-sm:[&>*]:shrink-0 max-sm:[&>*]:snap-center [&::-webkit-scrollbar]:hidden">
                  {IDEA_STATUSES.map((status) => (
                    <Column
                      key={status}
                      status={status}
                      count={shown.filter((i) => i.status === status).length}
                      dragging={activeId !== null}
                      onAdd={() => { setAdding(adding === status ? null : status); setDraft(""); }}
                      filtered={!!(pillar || effort)}
                      form={adding === status && (
                        <form onSubmit={(e) => { e.preventDefault(); void addIdea(status); }} className="rounded-xl border border-ink bg-white p-2.5">
                          <textarea autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} aria-label="New idea" placeholder="Describe the idea…" className="w-full resize-none text-sm outline-none" />
                          <div className="mt-1 flex justify-end gap-2"><button type="button" onClick={() => setAdding(null)} className="text-xs text-muted-foreground">Cancel</button><button type="submit" disabled={draft.trim().length < 3 || saving} className="rounded-md bg-ink px-3 py-1 text-xs font-semibold text-white disabled:opacity-40">{saving ? "Adding…" : "Add"}</button></div>
                        </form>
                      )}
                    >
                      {shown.filter((i) => i.status === status).map((idea) => (
                        <IdeaCardView key={idea.id} idea={idea} pillars={pillars} highlighted={highlight.includes(idea.id)} onMove={(s) => move(idea.id, s)} onDelete={() => remove(idea)} />
                      ))}
                    </Column>
                  ))}
                </div>
                <aside className="grid gap-4 md:grid-cols-2 2xl:h-[clamp(480px,calc(100dvh-250px),1100px)] 2xl:grid-cols-1 2xl:content-start 2xl:overflow-y-auto">
                  <section className="surface p-4"><h2 className="mb-3 font-semibold text-ink">Plans</h2>{data.plans.length ? <PlansList plans={data.plans.slice(0, 3)} compact /> : <p className="text-sm text-muted-foreground">Series and schedules from your brain dumps show up here.</p>}{data.plans.length > 3 && <Link href="/ideas?tab=plans" className="mt-3 block text-sm font-medium text-violet hover:underline">See all {data.plans.length} plans</Link>}</section>
                  <section className="surface p-4"><h2 className="mb-3 font-semibold text-ink">To-dos</h2><TodosList todos={data.todos.slice(0, 8)} />{data.todos.length > 8 && <Link href="/ideas?tab=todos" className="mt-3 block text-sm font-medium text-[#b4600f] hover:underline">See all {data.todos.length}</Link>}</section>
                </aside>
              </div>
              <DragOverlay dropAnimation={{ duration: 200, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }}>
                {activeId && ideas.find((i) => i.id === activeId) ? <DraggedCard idea={ideas.find((i) => i.id === activeId)!} pillars={pillars} /> : null}
              </DragOverlay>
            </DndContext>
          )
        )}
        {tab === "plans" && (data.plans.length ? <PlansList plans={data.plans} /> : <Empty art={<PlansArt />} title={meta.title} body={meta.subtitle} />)}
        {tab === "todos" && <div className="surface mx-auto max-w-2xl p-5">{data.todos.length ? <TodosList todos={data.todos} /> : <><TodosList todos={[]} /><Empty art={<TodosArt />} title={meta.title} body={meta.subtitle} /></>}</div>}
        {tab === "hooks" && (data.hooks.length ? <HooksList hooks={data.hooks} ideaTitles={ideaTitles} /> : <Empty art={<HooksArt />} title={meta.title} body={meta.subtitle} />)}
        {tab === "scripts" && (data.scripts.length ? <ScriptsList scripts={data.scripts} /> : <Empty art={<ScriptsArt />} title={meta.title} body={meta.subtitle} />)}
      </div>
    </div>
  );
}

const DOT: Record<IdeaStatus, string> = { idea: "bg-[#8a8d99]", scripting: "bg-violet", ready: "bg-lime", posted: "bg-[#2f9e57]" };

/** One column: its own grey panel, a header, and a list that scrolls on its own. It lights up when a card is over it. */
function Column({ status, count, dragging, filtered, onAdd, form, children }: { status: IdeaStatus; count: number; dragging: boolean; filtered: boolean; onAdd: () => void; form: React.ReactNode; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      aria-label={`${STATUS_LABELS[status]} column`}
      className={cn("flex h-[60dvh] min-h-0 flex-col rounded-2xl bg-[#e9eaee] p-2.5 transition-[background-color,box-shadow] duration-150 lg:h-full", isOver && "bg-[#e0e2e8] ring-2 ring-ink/25", dragging && !isOver && "ring-1 ring-dashed ring-ink/10")}
    >
      <div className="flex shrink-0 items-center justify-between px-1 pb-2.5 pt-0.5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
          <span className={cn("size-2.5 rounded-full", DOT[status])} />{STATUS_LABELS[status]}
          <span className="rounded-full bg-white px-2 py-0.5 text-xs tabular-nums text-muted-foreground">{count}</span>
        </h2>
        <button aria-label={`Add idea to ${STATUS_LABELS[status]}`} onClick={onAdd} className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-white hover:text-ink"><Plus className="size-4" /></button>
      </div>
      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain pb-1 pr-0.5 [scrollbar-color:rgba(11,11,15,0.25)_transparent] [scrollbar-width:thin]">
        {form}
        {children}
        {count === 0 && !form && (
          <p className={cn("rounded-xl border border-dashed px-3 py-8 text-center text-xs transition-colors", isOver ? "border-ink/40 bg-white/60 text-ink" : "border-ink/15 text-muted-foreground")}>
            {isOver ? "Drop to move here" : filtered ? "Nothing here with this filter" : "Drag an idea here"}
          </p>
        )}
      </div>
    </section>
  );
}
