"use client";

import { motion } from "motion/react";
import { Check, Loader2, Undo2, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type Proposal = { id: string; lines: string[]; clarify: string | null; said: string };
export type Applied = { id: string; lines: string[]; warnings: string[] };

/** What Goonj understood, to check before anything is written. Saying "haan" or "nahi" works too. */
export function ProposalCard({ proposal, busy, onApply, onDiscard }: { proposal: Proposal; busy: boolean; onApply: () => void; onDiscard: () => void }) {
  return (
    <motion.section initial={{ opacity: 0, y: -10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} role="region" aria-label="Goonj understood" className="sticky top-2 z-30 rounded-2xl border border-lime bg-white p-4 shadow-xl ring-1 ring-ink/5">
      <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Goonj understood</p>
      <p className="mt-1 text-sm italic text-muted-foreground">“{proposal.said.length > 140 ? `${proposal.said.slice(0, 140)}…` : proposal.said}”</p>
      <ul className="mt-3 space-y-1.5">
        {proposal.lines.map((l, i) => <li key={i} className="flex gap-2 text-[15px] text-ink"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-violet" />{l}</li>)}
      </ul>
      {proposal.clarify && <p className="mt-3 rounded-lg bg-orange-soft px-3 py-2 text-sm text-ink">Also: {proposal.clarify} <span className="text-muted-foreground">Say it again with the brand’s name.</span></p>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button onClick={onApply} disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4 text-lime" />}Looks right, save it</button>
        <button onClick={onDiscard} disabled={busy} className="inline-flex items-center gap-1.5 rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-accent disabled:opacity-60"><X className="size-4" />Discard</button>
        <span className="text-xs text-muted-foreground">or say “haan” / “nahi”</span>
      </div>
    </motion.section>
  );
}

export function AppliedCard({ applied, busy, onUndo, onDismiss }: { applied: Applied; busy: boolean; onUndo: () => void; onDismiss: () => void }) {
  return (
    <motion.section initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} role="status" aria-live="polite" className={cn("rounded-2xl bg-ink p-4 text-white")}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-semibold"><Check className="size-4 text-lime" />Saved</p>
          <ul className="mt-1.5 space-y-0.5 text-sm text-white/85">{applied.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
          {applied.warnings.map((w) => <p key={w} className="mt-2 rounded-lg bg-white/10 px-3 py-1.5 text-sm text-orange">{w}</p>)}
        </div>
        <button onClick={onUndo} disabled={busy} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/30 px-3 py-1.5 text-sm font-medium hover:bg-white/10 disabled:opacity-60">{busy ? <Loader2 className="size-3.5 animate-spin" /> : <Undo2 className="size-3.5" />}Undo</button>
        <button aria-label="Dismiss" onClick={onDismiss} className="shrink-0 text-white/60 hover:text-white"><X className="size-4" /></button>
      </div>
    </motion.section>
  );
}
