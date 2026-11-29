"use client";

import { useState } from "react";
import { Check, Loader2, Plus, X } from "lucide-react";
import { POINTS, type PointId } from "@/lib/linklab/points";
import { parseInstagramLink } from "@/lib/linklab/url";
import { useIsPhone } from "@/hooks/use-is-phone";
import { cn } from "@/lib/utils";

/** What the pasted text looks like, before Instagram says what it really is. */
export function linkKind(input: string): { label: string; ok: boolean } | null {
  if (!input.trim()) return null;
  const p = parseInstagramLink(input);
  if (!p.ok) return { label: "Check link", ok: false };
  if (p.kind === "profile") return { label: "Profile", ok: true };
  return { label: /\/p\//.test(p.canonical) ? "Post" : "Reel", ok: true };
}

type Props = {
  url: string;
  onUrl: (v: string) => void;
  onAnalyse: () => void;
  busy: boolean;
  points: PointId[];
  onPoints: (p: PointId[]) => void;
  questions: string[];
  onQuestions: (q: string[]) => void;
  /** The words the points came from, when they were spoken. */
  spoken?: string | null;
  error?: string | null;
  actionLabel?: string;
};

/** The link box, "Analyse", and the chips that say exactly what to find out. */
export function LinkBar({ url, onUrl, onAnalyse, busy, points, onPoints, questions, onQuestions, spoken, error, actionLabel = "Analyse", compact = false }: Props & { compact?: boolean }) {
  // On a report, a phone tucks the points away so the result is the first thing you see.
  const fold = useIsPhone() && compact;
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const kind = linkKind(url);
  const toggle = (id: PointId) => onPoints(points.includes(id) ? points.filter((p) => p !== id) : [...points, id]);

  const paste = async () => {
    try {
      onUrl((await navigator.clipboard.readText()).trim());
    } catch {
      /* clipboard blocked: the box still accepts a normal paste */
    }
  };
  const addQuestion = () => {
    const q = draft.trim();
    if (q.length < 3) return;
    if (!questions.includes(q)) onQuestions([...questions, q]);
    setDraft("");
    setAdding(false);
  };

  return (
    <div className="surface p-4 sm:p-5">
      <form onSubmit={(e) => { e.preventDefault(); onAnalyse(); }} className="flex flex-wrap items-center gap-2 sm:flex-nowrap sm:gap-3">
        <div className={cn("flex min-w-0 basis-full items-center gap-3 rounded-xl border bg-white px-3 py-2.5 sm:flex-1 sm:basis-0", error ? "border-destructive" : "border-border focus-within:border-ink")}>
          {kind && <span className={cn("shrink-0 rounded-md px-2 py-0.5 text-xs font-bold", kind.ok ? "bg-violet-soft text-violet" : "bg-destructive-soft text-destructive")}>{kind.label}</span>}
          <input value={url} onChange={(e) => onUrl(e.target.value)} aria-label="Instagram link" placeholder="Paste a reel, post or profile link, or a @handle" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground" inputMode="url" autoComplete="off" spellCheck={false} />
          {url && <button type="button" aria-label="Clear link" onClick={() => onUrl("")} className="text-muted-foreground hover:text-ink"><X className="size-4" /></button>}
          <button type="button" onClick={() => void paste()} className="shrink-0 rounded-lg border border-border px-3 py-1.5 text-sm font-medium hover:bg-accent">Paste</button>
        </div>
        <button type="submit" disabled={busy || !url.trim()} className="inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-ink px-6 font-semibold text-white disabled:opacity-50 sm:w-auto">
          {busy ? <><Loader2 className="size-4 animate-spin" />Starting…</> : actionLabel}
        </button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}

      {fold ? (
        <details className="group mt-3">
          <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">What you asked for · {points.length}<span className="text-xs font-medium text-violet group-open:hidden">Change</span></summary>
          <div className="mt-2">
      <p className="mt-3 text-sm font-semibold text-ink">
        What you asked for{spoken && <span className="font-normal text-muted-foreground"> · from your voice: “{spoken.length > 90 ? `${spoken.slice(0, 90)}…` : spoken}”</span>}
      </p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Points to include">
        {POINTS.map((p) => {
          const on = points.includes(p.id);
          return (
            <button key={p.id} type="button" aria-pressed={on} title={p.hint} onClick={() => toggle(p.id)} className={cn("inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors", on ? "border-[#c9c3ee] bg-violet-soft text-violet" : "border-border bg-white text-ink hover:bg-accent")}>
              {on && <Check className="size-3.5" />}{p.label}
            </button>
          );
        })}
        {questions.map((q) => (
          <span key={q} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#c9c3ee] bg-violet-soft px-3.5 py-1.5 text-sm font-medium text-violet">
            <span className="truncate">{q}</span>
            <button type="button" aria-label={`Remove ${q}`} onClick={() => onQuestions(questions.filter((x) => x !== q))}><X className="size-3.5" /></button>
          </span>
        ))}
        {adding ? (
          <form onSubmit={(e) => { e.preventDefault(); addQuestion(); }} className="inline-flex items-center gap-1 rounded-full border border-ink bg-white pl-3.5 pr-1.5">
            <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setAdding(false)} aria-label="Your own point" placeholder="e.g. kya ye trend pe hai?" maxLength={300} className="w-56 bg-transparent py-1.5 text-sm outline-none" />
            <button type="submit" disabled={draft.trim().length < 3} className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white disabled:opacity-40">Add</button>
          </form>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-3.5 py-1.5 text-sm text-muted-foreground hover:border-ink hover:text-ink"><Plus className="size-3.5" />Add a point</button>
        )}
      </div>
          </div>
        </details>
      ) : (
        <>
      <p className="mt-3 text-sm font-semibold text-ink">
        What you asked for{spoken && <span className="font-normal text-muted-foreground"> · from your voice: “{spoken.length > 90 ? `${spoken.slice(0, 90)}…` : spoken}”</span>}
      </p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Points to include">
        {POINTS.map((p) => {
          const on = points.includes(p.id);
          return (
            <button key={p.id} type="button" aria-pressed={on} title={p.hint} onClick={() => toggle(p.id)} className={cn("inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors", on ? "border-[#c9c3ee] bg-violet-soft text-violet" : "border-border bg-white text-ink hover:bg-accent")}>
              {on && <Check className="size-3.5" />}{p.label}
            </button>
          );
        })}
        {questions.map((q) => (
          <span key={q} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#c9c3ee] bg-violet-soft px-3.5 py-1.5 text-sm font-medium text-violet">
            <span className="truncate">{q}</span>
            <button type="button" aria-label={`Remove ${q}`} onClick={() => onQuestions(questions.filter((x) => x !== q))}><X className="size-3.5" /></button>
          </span>
        ))}
        {adding ? (
          <form onSubmit={(e) => { e.preventDefault(); addQuestion(); }} className="inline-flex items-center gap-1 rounded-full border border-ink bg-white pl-3.5 pr-1.5">
            <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setAdding(false)} aria-label="Your own point" placeholder="e.g. kya ye trend pe hai?" maxLength={300} className="w-56 bg-transparent py-1.5 text-sm outline-none" />
            <button type="submit" disabled={draft.trim().length < 3} className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white disabled:opacity-40">Add</button>
          </form>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-3.5 py-1.5 text-sm text-muted-foreground hover:border-ink hover:text-ink"><Plus className="size-3.5" />Add a point</button>
        )}
      </div>
        </>
      )}
    </div>
  );
}
