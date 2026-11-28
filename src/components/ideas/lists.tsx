"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { Check, Copy, FileText, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { addTodo, deleteHook, deletePlan, deleteTodo, setTodoDone } from "@/actions/ideas";
import { LANG_LABELS } from "@/lib/ideas/types";
import type { HookCard, PlanCard, ScriptRow, TodoCard } from "@/lib/ideas/view";
import { cn } from "@/lib/utils";

const ago = (iso: string) => {
  const mins = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  return mins < 60 ? `${mins} min ago` : mins < 1440 ? `${Math.round(mins / 60)} h ago` : `${Math.round(mins / 1440)} d ago`;
};

export function Empty({ art, title, body }: { art: React.ReactNode; title: string; body: string }) {
  return (
    <div className="flex flex-col items-center px-4 py-8 text-center">
      {art}
      <p className="mt-3 font-semibold text-ink">{title}</p>
      <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}

export function PlansList({ plans, compact }: { plans: PlanCard[]; compact?: boolean }) {
  const [, start] = useTransition();
  return (
    <ul className={cn("space-y-3", !compact && "grid gap-3 space-y-0 md:grid-cols-2")}>
      {plans.map((p) => (
        <li key={p.id} className="group rounded-xl border border-border bg-white p-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold leading-snug text-ink">{p.goal}</h3>
            <button aria-label={`Delete plan ${p.goal}`} onClick={() => start(async () => { await deletePlan(p.id); })} className="text-muted-foreground opacity-0 transition-opacity hover:text-destructive focus:opacity-100 group-hover:opacity-100"><Trash2 className="size-4" /></button>
          </div>
          {p.timeframe && <p className="mt-1 text-xs font-medium text-violet">{p.timeframe}</p>}
          {p.steps.length > 0 && (
            <ol className={cn("mt-2 space-y-1.5 text-sm text-muted-foreground", compact && "line-clamp-3")}>
              {(compact ? p.steps.slice(0, 3) : p.steps).map((s, i) => (
                <li key={i} className="flex gap-2"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-violet-soft text-xs font-bold text-violet">{i + 1}</span>{s}</li>
              ))}
            </ol>
          )}
        </li>
      ))}
    </ul>
  );
}

export function TodosList({ todos }: { todos: TodoCard[] }) {
  const [text, setText] = useState("");
  const [, start] = useTransition();
  const [items, flip] = useOptimistic(todos, (state, id: string) => state.map((x) => (x.id === id ? { ...x, done: !x.done } : x)));

  const toggle = (t: TodoCard) =>
    start(async () => {
      flip(t.id);
      await setTodoDone(t.id, !t.done);
    });
  const add = () => {
    const v = text.trim();
    if (v.length < 2) return;
    setText("");
    start(async () => {
      const r = await addTodo(v);
      if (!r.ok) toast.error(r.error);
    });
  };
  const open = items.filter((t) => !t.done);
  const done = items.filter((t) => t.done);

  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); add(); }} className="mb-3 flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} aria-label="New to-do" placeholder="Add a to-do…" className="min-w-0 flex-1 rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none focus:border-ink" />
        <button type="submit" disabled={text.trim().length < 2} aria-label="Add to-do" className="grid size-9 place-items-center rounded-lg bg-ink text-white disabled:opacity-40"><Plus className="size-4" /></button>
      </form>
      <ul className="space-y-1.5">
        {[...open, ...done].map((t) => (
          <li key={t.id} className="group flex items-start gap-2.5 rounded-lg px-1 py-1.5">
            <button role="checkbox" aria-checked={t.done} aria-label={`${t.done ? "Reopen" : "Finish"} ${t.text}`} onClick={() => toggle(t)} className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border-2 transition-colors", t.done ? "border-ink bg-lime" : "border-border bg-white hover:border-ink")}>
              {t.done && <Check className="size-3.5 text-ink" strokeWidth={3} />}
            </button>
            <span className={cn("flex-1 text-sm leading-snug", t.done ? "text-muted-foreground line-through" : "text-ink")}>{t.text}</span>
            {t.due && <span className="rounded-md bg-orange-soft px-1.5 py-0.5 text-xs font-medium text-[#b4600f]">{t.due}</span>}
            <button aria-label={`Delete ${t.text}`} onClick={() => start(async () => { await deleteTodo(t.id); })} className="text-muted-foreground opacity-0 hover:text-destructive focus:opacity-100 group-hover:opacity-100"><Trash2 className="size-3.5" /></button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HooksList({ hooks, ideaTitles }: { hooks: HookCard[]; ideaTitles: Record<string, string> }) {
  const [, start] = useTransition();
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {hooks.map((h) => (
        <li key={h.id} className="group rounded-xl border border-border bg-white p-4">
          <p className="text-[15px] font-medium leading-snug text-ink">“{h.text}”</p>
          <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="truncate">{h.ideaId && ideaTitles[h.ideaId] ? <Link href={`/ideas/${h.ideaId}`} className="hover:underline">{ideaTitles[h.ideaId]}</Link> : "Saved hook"}</span>
            <span className="flex gap-1">
              <button aria-label="Copy hook" onClick={() => { void navigator.clipboard?.writeText(h.text); toast.success("Hook copied"); }} className="grid size-7 place-items-center rounded-md hover:bg-accent"><Copy className="size-3.5" /></button>
              <button aria-label="Remove hook" onClick={() => start(async () => { await deleteHook(h.id); })} className="grid size-7 place-items-center rounded-md hover:bg-accent hover:text-destructive"><Trash2 className="size-3.5" /></button>
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ScriptsList({ scripts }: { scripts: ScriptRow[] }) {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-white">
      {scripts.map((s) => (
        <li key={s.id}>
          <Link href={`/ideas/${s.ideaId}`} className="flex items-center gap-3 px-4 py-3 hover:bg-accent/60">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-ink"><FileText className="size-4" /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-ink">{s.ideaTitle}</span>
              <span className="block truncate text-sm text-muted-foreground">“{s.hook}”</span>
            </span>
            <span className="hidden text-xs text-muted-foreground sm:block">{s.durationS}s · {LANG_LABELS[s.lang]} · v{s.version}</span>
            <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", s.status === "ready" ? "bg-lime-soft text-[#3f5a00]" : "bg-muted text-muted-foreground")}>{s.status === "ready" ? "Ready" : "Draft"}</span>
            <span className="hidden w-20 text-right text-xs text-muted-foreground md:block">{ago(s.updatedAt)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
