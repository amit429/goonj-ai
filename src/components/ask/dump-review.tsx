"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Check, Clock, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { proposeSaveItems } from "@/actions/ask";
import { Button } from "@/components/ui/button";
import type { Block } from "@/lib/ask/blocks";
import { cn } from "@/lib/utils";
import { useAsk } from "./ask-provider";

type Dump = Extract<Block, { type: "dump" }>;

function Check_({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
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
  const all = useMemo(
    () => ({ ideas: block.ideas.map((i) => i.id), plans: block.plans.map((p) => p.id), todos: block.todos.map((t) => t.id) }),
    [block],
  );
  const [sel, setSel] = useState(() => ({ ideas: new Set(all.ideas), plans: new Set(all.plans), todos: new Set(all.todos) }));
  const total = all.ideas.length + all.plans.length + all.todos.length;
  const chosen = sel.ideas.size + sel.plans.size + sel.todos.size;

  const toggle = (group: "ideas" | "plans" | "todos", id: string) =>
    setSel((s) => {
      const next = new Set(s[group]);
      if (!next.delete(id)) next.add(id);
      return { ...s, [group]: next };
    });
  const setGroup = (value: boolean) =>
    setSel({ ideas: new Set(value ? all.ideas : []), plans: new Set(value ? all.plans : []), todos: new Set(value ? all.todos : []) });

  const save = () =>
    start(async () => {
      if (!messageId) return;
      const r = await proposeSaveItems(messageId, { ideas: [...sel.ideas], plans: [...sel.plans], todos: [...sel.todos] });
      if (!r.ok) toast.error(r.error ?? "Couldn't prepare that.");
      else router.refresh();
    });

  const parts = [
    sel.ideas.size && `${sel.ideas.size} idea${sel.ideas.size > 1 ? "s" : ""}`,
    sel.plans.size && `${sel.plans.size} plan${sel.plans.size > 1 ? "s" : ""}`,
    sel.todos.size && `${sel.todos.size} to-do${sel.todos.size > 1 ? "s" : ""}`,
  ].filter(Boolean);

  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-ink p-6 text-white">
        <p className="text-xs font-semibold uppercase tracking-wide text-white/50">Summary</p>
        <p className="mt-2 text-xl leading-snug">{block.summary}</p>
      </section>

      {block.ideas.length > 0 && (
        <Section title={`Ideas · ${block.ideas.length}`} hint="→ Ideas board">
          <div className="grid gap-3 md:grid-cols-2">
            {block.ideas.map((idea) => {
              const on = sel.ideas.has(idea.id);
              return (
                <div key={idea.id} className={cn("flex gap-3 rounded-2xl border-2 p-4", on ? "border-ink" : "border-border")}>
                  <Check_ checked={on} onChange={() => toggle("ideas", idea.id)} label={`Select idea: ${idea.title}`} />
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
                <Check_ checked={sel.plans.has(plan.id)} onChange={() => toggle("plans", plan.id)} label={`Select plan: ${plan.goal}`} />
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
                <Check_ checked={sel.todos.has(t.id)} onChange={() => toggle("todos", t.id)} label={`Select to-do: ${t.text}`} />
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
                <span className="mt-1 flex items-center gap-1.5 text-sm text-ink/60">
                  <Search className="size-3.5" /> <Clock className="size-3.5" /> Runs in Web research once it&rsquo;s ready
                </span>
              </div>
            ))}
          </div>
        </Section>
      )}

      {total > 0 && (
        <div className="surface sticky bottom-28 flex flex-wrap items-center gap-3 p-4">
          {block.saved ? (
            <p className="flex items-center gap-2 font-semibold text-ink"><Check className="size-5 text-success" /> Saved to your Ideas board</p>
          ) : (
            <>
              <p className="text-[15px] text-ink">
                <b>{chosen} of {total} selected</b>
                {parts.length > 0 && <span className="text-muted-foreground"> · {parts.join(", ")}</span>}
              </p>
              <button type="button" onClick={() => setGroup(chosen !== total)} className="text-sm font-semibold text-violet hover:underline">
                {chosen === total ? "Clear all" : "Select all"}
              </button>
              <Button className="ml-auto" disabled={chosen === 0 || pending || !messageId} onClick={save}>
                {pending && <Loader2 className="animate-spin" />}
                Save {chosen} item{chosen === 1 ? "" : "s"}
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
