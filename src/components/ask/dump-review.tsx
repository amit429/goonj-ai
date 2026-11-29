"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore, useTransition } from "react";
import { createPortal } from "react-dom";
import { Check, Loader2, Mic, Search, X } from "lucide-react";
import { toast } from "sonner";
import { proposeSaveItems } from "@/actions/ask";
import { Button } from "@/components/ui/button";
import { startVoice } from "@/components/voice/voice-target";
import type { Block } from "@/lib/ask/blocks";
import { cn } from "@/lib/utils";
import { useAsk } from "./ask-provider";

type Dump = Extract<Block, { type: "dump" }>;

function Check_({ checked, onChange, label, saved }: { checked: boolean; onChange: () => void; label: string; saved?: boolean }) {
  // Saved items are locked: a green tick, not a control.
  if (saved) {
    return (
      <span role="img" aria-label={`Saved: ${label}`} title="Saved to your Ideas board" className="grid size-5 shrink-0 place-items-center rounded-md bg-success text-white">
        <Check className="size-3.5" strokeWidth={3} />
      </span>
    );
  }
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={cn("grid size-5 shrink-0 place-items-center rounded-md border-2 transition-colors", checked ? "border-ink bg-ink text-white" : "border-ink/30 bg-white")}
    >
      {checked && <Check className="size-3.5" strokeWidth={3} />}
    </button>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="surface p-5">
      <h3 className="font-semibold text-ink">
        {title} {hint && <span className="font-normal text-muted-foreground">· {hint}</span>}
      </h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** The brain-dump review sheet: tick what to keep, save once after one yes. */
export function DumpReview({ block, messageId }: { block: Dump; messageId: string | null }) {
  const router = useRouter();
  const { send } = useAsk();
  const [pending, start] = useTransition();
  const [filter, setFilter] = useState<"all" | "ideas" | "plans" | "todos" | "asks">("all");
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const all = useMemo(
    () => ({ ideas: block.ideas.map((i) => i.id), plans: block.plans.map((p) => p.id), todos: block.todos.map((t) => t.id) }),
    [block],
  );
  // Items already saved are locked. (Older dumps only have the all-or-nothing flag.)
  const saved = useMemo(
    () => new Set(block.saved ? [...all.ideas, ...all.plans, ...all.todos] : (block.savedIds ?? [])),
    [block.saved, block.savedIds, all],
  );
  const open = useMemo(
    () => ({ ideas: all.ideas.filter((id) => !saved.has(id)), plans: all.plans.filter((id) => !saved.has(id)), todos: all.todos.filter((id) => !saved.has(id)) }),
    [all, saved],
  );
  // First visit: everything ticked. After a partial save, what's left starts unticked (you left it out on purpose).
  const [sel, setSel] = useState(() => {
    const none = saved.size === 0;
    return { ideas: new Set(none ? open.ideas : []), plans: new Set(none ? open.plans : []), todos: new Set(none ? open.todos : []) };
  });
  const total = open.ideas.length + open.plans.length + open.todos.length; // still savable
  const chosen = [...sel.ideas, ...sel.plans, ...sel.todos].filter((id) => !saved.has(id)).length;
  const savedCount = all.ideas.length + all.plans.length + all.todos.length - total;

  const toggle = (group: "ideas" | "plans" | "todos", id: string) =>
    setSel((s) => {
      const next = new Set(s[group]);
      if (!next.delete(id)) next.add(id);
      return { ...s, [group]: next };
    });
  const setGroup = (value: boolean) =>
    setSel({ ideas: new Set(value ? open.ideas : []), plans: new Set(value ? open.plans : []), todos: new Set(value ? open.todos : []) });

  const save = () =>
    start(async () => {
      if (!messageId) return;
      const r = await proposeSaveItems(messageId, { ideas: [...sel.ideas].filter((i) => !saved.has(i)), plans: [...sel.plans].filter((i) => !saved.has(i)), todos: [...sel.todos].filter((i) => !saved.has(i)) });
      if (!r.ok) toast.error(r.error ?? "Couldn't prepare that.");
      else router.refresh();
    });

  const n = { ideas: [...sel.ideas].filter((i) => !saved.has(i)).length, plans: [...sel.plans].filter((i) => !saved.has(i)).length, todos: [...sel.todos].filter((i) => !saved.has(i)).length };
  const parts = [
    n.ideas && `${n.ideas} idea${n.ideas > 1 ? "s" : ""}`,
    n.plans && `${n.plans} plan${n.plans > 1 ? "s" : ""}`,
    n.todos && `${n.todos} to-do${n.todos > 1 ? "s" : ""}`,
  ].filter(Boolean);

  type Group = "ideas" | "plans" | "todos";
  type Row = { group: Group; id: string; tag: string; tagCls: string; title: string; sub: string };
  const rows: Row[] = [
    ...block.ideas.map((i): Row => ({ group: "ideas", id: i.id, tag: "IDEA", tagCls: "bg-lime-soft text-[#3f5a00]", title: i.title, sub: i.pillar ? `Goes to Ideas › ${i.pillar}` : "Goes to the Ideas board" })),
    ...block.plans.map((p): Row => ({ group: "plans", id: p.id, tag: "PLAN", tagCls: "bg-violet-soft text-violet", title: p.goal, sub: p.timeframe ?? (p.steps[0] ? p.steps[0] : "A plan with steps") })),
    ...block.todos.map((t): Row => ({ group: "todos", id: t.id, tag: "TO-DO", tagCls: "bg-muted text-ink", title: t.text, sub: t.due ? `Due ${t.due}` : "Goes to your to-dos" })),
  ];
  const asks = block.questions.length + block.research.length;
  const filters: { id: "all" | Group | "asks"; label: string; n: number }[] = [
    { id: "all", label: "All", n: rows.length + asks }, { id: "ideas", label: "Ideas", n: block.ideas.length }, { id: "plans", label: "Plans", n: block.plans.length },
    { id: "todos", label: "To-dos", n: block.todos.length }, { id: "asks", label: "Research", n: asks },
  ];
  const phoneView = (
    <div className="space-y-3.5 lg:hidden" aria-label="Brain dump items">
      <div role="group" aria-label="Filter items" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {filters.filter((f) => f.id === "all" || f.n > 0).map((f) => (
          <button key={f.id} onClick={() => setFilter(f.id)} aria-pressed={filter === f.id} className={cn("shrink-0 rounded-full border px-4 py-2.5 text-[15px] font-bold transition-colors", filter === f.id ? "border-ink bg-ink text-white" : "border-border bg-white text-ink")}>{f.label} {f.n}</button>
        ))}
      </div>
      <ul className="space-y-2.5">
        {rows.filter((r) => filter === "all" || filter === r.group).map((r) => {
          const isSaved = saved.has(r.id);
          const on = !isSaved && sel[r.group].has(r.id);
          return (
            <li key={r.id} data-dump-row className={cn("flex items-center gap-3 rounded-2xl border border-border bg-white p-3.5 transition-opacity", !on && !isSaved && "opacity-55")}>
              <span className={cn("shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-extrabold tracking-wide", r.tagCls)}>{r.tag}</span>
              <span className="min-w-0 flex-1">
                <span className={cn("block text-[16px] font-semibold leading-snug text-ink", !on && !isSaved && "line-through decoration-ink/40")}>{r.title}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{isSaved ? "Saved" : on ? r.sub : "Marked as discard"}</span>
              </span>
              {isSaved ? (
                <span role="img" aria-label={`Saved: ${r.title}`} className="grid size-10 shrink-0 place-items-center rounded-xl bg-success text-white"><Check className="size-5" strokeWidth={3} /></span>
              ) : (
                <>
                  <button type="button" onClick={() => on && toggle(r.group, r.id)} aria-label={`Discard: ${r.title}`} aria-pressed={!on} className={cn("grid size-10 shrink-0 place-items-center rounded-xl border", !on ? "border-ink/20 bg-muted text-ink" : "border-border bg-white text-muted-foreground")}><X className="size-[18px]" /></button>
                  <button type="button" onClick={() => !on && toggle(r.group, r.id)} aria-label={`Keep: ${r.title}`} aria-pressed={on} className={cn("grid size-10 shrink-0 place-items-center rounded-xl", on ? "bg-ink text-white" : "bg-muted text-muted-foreground")}><Check className="size-[18px]" strokeWidth={2.6} /></button>
                </>
              )}
            </li>
          );
        })}
        {(filter === "all" || filter === "asks") && block.questions.map((q) => (
          <li key={q} className="flex items-center gap-3 rounded-2xl border border-border bg-white p-3.5">
            <span className="shrink-0 rounded-lg bg-[#fdf0f4] px-2.5 py-1.5 text-xs font-extrabold tracking-wide text-[#b4285a]">OPEN</span>
            <span className="min-w-0 flex-1 text-[16px] font-semibold leading-snug text-ink">{q}</span>
            <button type="button" onClick={() => send(q, { via: "typed", context: block.summary }, "", "brainstorm")} className="shrink-0 rounded-xl border border-border px-3 py-2 text-sm font-bold text-violet">Brainstorm</button>
          </li>
        ))}
        {(filter === "all" || filter === "asks") && block.research.map((r) => (
          <li key={r} className="flex items-center gap-3 rounded-2xl border border-border bg-white p-3.5">
            <span className="shrink-0 rounded-lg bg-sky-soft px-2.5 py-1.5 text-xs font-extrabold tracking-wide text-sky">RESEARCH</span>
            <span className="min-w-0 flex-1 text-[16px] font-semibold leading-snug text-ink">{r}<span className="block text-sm font-normal text-muted-foreground">Runs a web brief</span></span>
            <Link href={`/research?ask=${encodeURIComponent(r)}`} className="shrink-0 rounded-xl border border-border px-3 py-2 text-sm font-bold text-violet">Research</Link>
          </li>
        ))}
        {rows.length + asks === 0 && <li className="surface px-6 py-10 text-center text-sm text-muted-foreground">Nothing in this dump to keep. Try saying a bit more.</li>}
      </ul>
      {mounted && createPortal(
        <div className="fixed inset-x-0 bottom-0 z-50 flex items-center gap-3 border-t border-border bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 lg:hidden print:hidden">
          <button type="button" onClick={() => startVoice("dump")} aria-label="Add to this dump by voice" className="grid size-14 shrink-0 place-items-center rounded-2xl bg-lime text-ink active:scale-95"><Mic className="size-5" /></button>
          {total === 0 && savedCount > 0 ? (
            <p className="flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-success-soft text-[16px] font-bold text-success"><Check className="size-5" />All saved</p>
          ) : (
            <button type="button" disabled={chosen === 0 || pending || !messageId} onClick={save} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-ink text-[17px] font-bold text-white disabled:opacity-40">
              {pending && <Loader2 className="size-4 animate-spin" />}{chosen === 0 ? "Keep something to save" : `Save ${chosen} item${chosen === 1 ? "" : "s"}`}
            </button>
          )}
        </div>,
        document.body,
      )}
    </div>
  );

  return (
    <>
    {phoneView}
    <div className="hidden space-y-4 lg:block">
      <section className="rounded-3xl bg-ink p-6 text-white">
        <p className="text-xs font-semibold uppercase tracking-wide text-white/50">Summary</p>
        <p className="mt-2 text-xl leading-snug">{block.summary}</p>
      </section>

      {block.ideas.length > 0 && (
        <Section title={`Ideas · ${block.ideas.length}`} hint="→ Ideas board">
          <div className="grid gap-3 md:grid-cols-2">
            {block.ideas.map((idea) => {
              const isSaved = saved.has(idea.id);
              const on = !isSaved && sel.ideas.has(idea.id);
              return (
                <div key={idea.id} className={cn("flex gap-3 rounded-2xl border-2 p-4", isSaved ? "border-success/40 bg-success-soft/40" : on ? "border-ink" : "border-border")}>
                  <Check_ checked={on} saved={isSaved} onChange={() => toggle("ideas", idea.id)} label={`Select idea: ${idea.title}`} />
                  <div className="min-w-0">
                    <p className="font-semibold leading-snug text-ink">{idea.title}</p>
                    {idea.hook && <p className="mt-1 text-sm text-muted-foreground">Hook: “{idea.hook}”</p>}
                    <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                      {idea.pillar && <span className="rounded-md bg-violet-soft px-1.5 py-0.5 font-semibold text-violet">{idea.pillar}</span>}
                      {idea.format && <span className="text-ink/70">{idea.format}</span>}
                      <span className="text-violet">{idea.basis}</span>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {block.plans.length > 0 && (
        <Section title={`Plans · ${block.plans.length}`}>
          <ul className="space-y-3">
            {block.plans.map((plan) => (
              <li key={plan.id} className="flex gap-3">
                <Check_ checked={sel.plans.has(plan.id)} saved={saved.has(plan.id)} onChange={() => toggle("plans", plan.id)} label={`Select plan: ${plan.goal}`} />
                <div>
                  <p className="text-[15px] font-medium text-ink">{plan.goal}</p>
                  {plan.timeframe && <p className="text-sm text-muted-foreground">{plan.timeframe}</p>}
                  {plan.steps.length > 0 && <ol className="mt-1 list-decimal pl-5 text-sm text-ink/80">{plan.steps.map((s) => <li key={s}>{s}</li>)}</ol>}
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {block.todos.length > 0 && (
        <Section title={`To-dos · ${block.todos.length}`}>
          <ul className="space-y-2.5">
            {block.todos.map((t) => (
              <li key={t.id} className="flex items-center gap-3">
                <Check_ checked={sel.todos.has(t.id)} saved={saved.has(t.id)} onChange={() => toggle("todos", t.id)} label={`Select to-do: ${t.text}`} />
                <span className="flex-1 text-[15px] text-ink">{t.text}</span>
                {t.due && <span className="text-sm text-muted-foreground">{t.due}</span>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {(block.questions.length > 0 || block.research.length > 0) && (
        <Section title="Open questions" hint="research asks">
          <div className="space-y-2">
            {block.questions.map((q) => (
              <div key={q} className="rounded-xl bg-[#fdf0f4] p-3 text-[15px] text-ink">
                {q}
                <button type="button" onClick={() => send(q, { via: "typed", context: block.summary }, "", "brainstorm")} className="mt-1 block text-sm font-semibold text-violet hover:underline">
                  Brainstorm this
                </button>
              </div>
            ))}
            {block.research.map((r) => (
              <div key={r} className="rounded-xl bg-lime-soft/70 p-3 text-[15px] text-ink">
                {r}
                <Link href={`/research?ask=${encodeURIComponent(r)}`} className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-violet hover:underline">
                  <Search className="size-3.5" /> Research this
                </Link>
              </div>
            ))}
          </div>
        </Section>
      )}

      {(total > 0 || savedCount > 0) && (
        <div className="surface sticky bottom-28 flex flex-wrap items-center gap-3 p-4">
          {total === 0 ? (
            <p className="flex items-center gap-2 font-semibold text-ink"><Check className="size-5 text-success" /> All saved to your Ideas board</p>
          ) : (
            <>
              <p className="text-[15px] text-ink">
                <b>{chosen} of {total} selected</b>
                {parts.length > 0 && <span className="text-muted-foreground"> · {parts.join(", ")}</span>}
                {savedCount > 0 && <span className="ml-2 inline-flex items-center gap-1 text-sm text-success"><Check className="size-3.5" />{savedCount} already saved</span>}
              </p>
              <button type="button" onClick={() => setGroup(chosen !== total)} className="text-sm font-semibold text-violet hover:underline">
                {chosen === total ? "Clear all" : "Select all"}
              </button>
              <Button className="ml-auto" disabled={chosen === 0 || pending || !messageId} onClick={save}>
                {pending && <Loader2 className="animate-spin" />}
                {chosen === 0 ? "Select items to save" : `Save ${chosen} item${chosen === 1 ? "" : "s"}${savedCount > 0 ? " more" : ""}`}
              </Button>
            </>
          )}
        </div>
      )}
    </div>
    </>
  );
}
