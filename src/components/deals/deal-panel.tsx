"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, FileText, Loader2, MoreHorizontal, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { addMilestone, addPayment, deleteDeal, deleteMilestone, deletePayment, moveDeal, raiseInvoice, scriptForDeal, setPaymentStatus, toggleMilestone, updateDeal } from "@/actions/deals";
import { BrandAvatar } from "@/components/deals/bits";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { feeText, paidSummary } from "@/lib/deals/display";
import { fmtDay, formatInr, parseDay, parseMoneyRange } from "@/lib/deals/money";
import { type DealView, PROGRESS_STEPS, STEP_LABELS } from "@/lib/deals/types";
import { cn } from "@/lib/utils";

/** One detail that can be changed in place: click, type, Enter. Money accepts "60K" or "40-45K"; days accept "16 Dec". */
function Field({ label, value, shown, kind = "text", onSave, placeholder }: { label: string; value: string; shown?: string; kind?: "text" | "money" | "day"; onSave: (v: string) => Promise<void> | void; placeholder?: string }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const commit = async () => {
    setEditing(false);
    if (draft.trim() !== value.trim()) await onSave(draft.trim());
  };
  return (
    <div className="flex items-baseline gap-3 text-sm">
      <dt className="w-24 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 flex-1">
        {editing ? (
          <input autoFocus value={draft} aria-label={label} onChange={(e) => setDraft(e.target.value)} onBlur={() => void commit()} onKeyDown={(e) => { if (e.key === "Enter") void commit(); if (e.key === "Escape") setEditing(false); }} placeholder={placeholder ?? (kind === "money" ? "e.g. 60K or 40-45K" : kind === "day" ? "e.g. 16 Dec" : "")} className="w-full rounded-md border border-ink px-2 py-1 outline-none" />
        ) : (
          <button onClick={() => { setDraft(value); setEditing(true); }} aria-label={`Edit ${label}`} className={cn("w-full rounded-md px-1 py-0.5 text-left font-medium hover:bg-accent", !(shown ?? value) && "font-normal text-muted-foreground")}>{(shown ?? value) || "Add"}</button>
        )}
      </dd>
    </div>
  );
}

export function DealPanel({ deal, onClose }: { deal: DealView; onClose?: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [task, setTask] = useState("");
  const [taskDay, setTaskDay] = useState("");
  const [adding, setAdding] = useState(false);
  const [pay, setPay] = useState({ kind: "advance" as "advance" | "balance" | "full", amount: "", due: "" });
  const [lostReason, setLostReason] = useState<string | null>(null);

  const run = (label: string, fn: () => Promise<{ ok: boolean; error?: string } | unknown>) => start(async () => {
    const r = (await fn()) as { ok?: boolean; error?: string } | undefined;
    if (r && r.ok === false) toast.error(r.error ?? "That didn't work.");
  });
  const edit = (patch: Parameters<typeof updateDeal>[1]) => run("edit", () => updateDeal(deal.id, patch));
  const idx = PROGRESS_STEPS.indexOf(deal.step);
  const sub = [deal.source && deal.source[0].toUpperCase() + deal.source.slice(1), deal.warmth, deal.contact && `contact ${deal.contact.name}`].filter(Boolean).join(" · ");
  const received = paidSummary(deal);

  const script = async () => {
    setBusy("script");
    const r = await scriptForDeal(deal.id);
    setBusy(null);
    if (r.ok) router.push(`/ideas/${r.ideaId}`); else toast.error(r.error);
  };
  const invoice = async () => {
    setBusy("invoice");
    const r = await raiseInvoice(deal.id);
    setBusy(null);
    if (r.ok) router.push(`/deals/${deal.id}/invoice`); else toast.error(r.error);
  };

  return (
    <section aria-label={`${deal.brand} deal`} className="surface space-y-5 p-5">
      <header className="flex items-start gap-3">
        <BrandAvatar brand={deal.brand} className="size-11 text-sm" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-bold leading-tight text-ink">{deal.brand}{deal.title && <span className="font-semibold"> · {deal.title}</span>}</h2>
          <p className="truncate text-sm text-muted-foreground">{sub || "No source or contact yet"}</p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><button aria-label="More for this deal" className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-ink"><MoreHorizontal className="size-4" /></button></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {deal.step !== "lost" && <DropdownMenuItem onSelect={() => setLostReason("")}>Mark as lost</DropdownMenuItem>}
            {deal.step === "lost" && <DropdownMenuItem onSelect={() => run("reopen", () => moveDeal(deal.id, "talks"))}>Reopen deal</DropdownMenuItem>}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => { if (window.confirm(`Delete the ${deal.brand} deal and everything on it?`)) run("delete", async () => { const r = await deleteDeal(deal.id); if (r.ok) onClose?.(); return r; }); }}><Trash2 className="size-4" />Delete deal</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {onClose && <button aria-label="Close deal" onClick={onClose} className="grid size-8 place-items-center rounded-lg border border-border text-muted-foreground hover:bg-accent hover:text-ink"><X className="size-4" /></button>}
      </header>

      {lostReason !== null && (
        <form onSubmit={(e) => { e.preventDefault(); run("lost", async () => { const r = await updateDeal(deal.id, { notes: lostReason ? `${deal.notes ? `${deal.notes}\n` : ""}Lost: ${lostReason}` : undefined }); await moveDeal(deal.id, "lost"); setLostReason(null); return r; }); }} className="flex gap-2 rounded-xl bg-muted/70 p-2">
          <input autoFocus value={lostReason} onChange={(e) => setLostReason(e.target.value)} aria-label="Why was it lost" placeholder="Why? (optional)" className="min-w-0 flex-1 rounded-lg border border-border bg-white px-3 py-1.5 text-sm outline-none focus:border-ink" />
          <button type="submit" className="rounded-lg bg-ink px-3 py-1.5 text-sm font-semibold text-white">Mark lost</button>
          <button type="button" onClick={() => setLostReason(null)} className="px-2 text-sm text-muted-foreground">Cancel</button>
        </form>
      )}

      {deal.step === "lost" ? (
        <p className="rounded-xl bg-destructive-soft px-4 py-2.5 text-sm text-destructive">Lost{deal.lostReason ? `: ${deal.lostReason}` : ""}</p>
      ) : (
        <div role="group" aria-label="Deal stage">
          <div className="grid grid-cols-6 gap-1">
            {PROGRESS_STEPS.map((s, i) => (
              <button key={s} onClick={() => run("move", () => moveDeal(deal.id, s))} aria-label={`Move to ${STEP_LABELS[s]}`} aria-current={s === deal.step ? "step" : undefined} className={cn("h-1.5 rounded-full transition-colors", i < idx ? "bg-ink" : i === idx ? "bg-violet" : "bg-[#dcdde3] hover:bg-[#c5c7d0]")} />
            ))}
          </div>
          <div className="mt-1 grid grid-cols-6 gap-1 text-[11px] text-muted-foreground">{PROGRESS_STEPS.map((s) => <span key={s} className={cn(s === deal.step && "font-bold text-ink")}>{STEP_LABELS[s]}</span>)}</div>
        </div>
      )}

      <dl className="space-y-1.5">
        <Field label="Fee" value={deal.feeInr ? (deal.feeMaxInr ? `${deal.feeInr}-${deal.feeMaxInr}` : String(deal.feeInr)) : ""} shown={deal.feeInr ? `${feeText(deal)}${received ? ` · ${received}` : ""}` : ""} kind="money" onSave={(v) => { const r = parseMoneyRange(v); edit(r ? { feeInr: r.low, feeMaxInr: r.high } : { feeInr: null, feeMaxInr: null }); }} />
        <Field label="Scope" value={deal.scope} onSave={(v) => edit({ scope: v })} placeholder="e.g. 1 reel + 2 stories" />
        <Field label="Usage rights" value={deal.usageRights} onSave={(v) => edit({ usageRights: v })} placeholder="e.g. 30 days, organic + paid" />
        <Field label="Exclusivity" value={deal.exclusivity} onSave={(v) => edit({ exclusivity: v })} placeholder="e.g. no audio brands, 15 days" />
        <Field label="Payment" value={deal.paymentTerms} onSave={(v) => edit({ paymentTerms: v })} placeholder="e.g. 50% advance, balance in 30 days" />
        <Field label="Next step" value={deal.nextAction} onSave={(v) => edit({ nextAction: v })} placeholder="e.g. reply, send draft" />
        <Field label="Next date" value={deal.nextActionOn ?? ""} shown={deal.nextActionOn ? fmtDay(deal.nextActionOn, { weekday: true }) : ""} kind="day" onSave={(v) => { const d = parseDay(v); edit({ nextActionOn: d }); }} />
      </dl>

      <section aria-label="Payments">
        <div className="mb-1.5 flex items-center justify-between"><h3 className="text-sm font-semibold text-ink">Payments</h3><button onClick={() => setAdding((a) => !a)} className="inline-flex items-center gap-1 text-xs font-semibold text-violet hover:underline"><Plus className="size-3" />Add</button></div>
        {deal.payments.length === 0 && !adding && <p className="text-sm text-muted-foreground">No payments yet. Say “advance 30K aa gaya”.</p>}
        <ul className="space-y-1.5">
          {deal.payments.map((p) => (
            <li key={p.id} className="group flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 text-sm">
              <span className="flex-1 text-ink">{formatInr(p.amountInr)} <span className="text-muted-foreground">{p.kind}{p.invoiceNo ? ` · #${p.invoiceNo}` : ""}{p.dueOn && p.status !== "received" ? ` · due ${fmtDay(p.dueOn, { weekday: true })}` : ""}{p.receivedOn ? ` · ${fmtDay(p.receivedOn)}` : ""}</span></span>
              <span className={cn("rounded-md px-2 py-0.5 text-xs font-semibold", p.status === "received" ? "bg-lime-soft text-[#3f5a00]" : p.status === "invoiced" ? "bg-sky-soft text-sky" : "bg-orange-soft text-[#b4600f]")}>{p.status === "received" ? "Received" : p.status === "invoiced" ? "Invoiced" : "Expected"}</span>
              {p.status !== "received" && <button onClick={() => run("pay", () => setPaymentStatus(p.id, "received"))} aria-label={`Mark ${formatInr(p.amountInr)} received`} className="rounded-md border border-border bg-white px-2 py-0.5 text-xs font-semibold hover:bg-accent">Received</button>}
              <button onClick={() => run("pay", () => deletePayment(p.id))} aria-label="Delete payment" className="text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100 focus:opacity-100"><Trash2 className="size-3.5" /></button>
            </li>
          ))}
        </ul>
        {adding && (
          <form onSubmit={(e) => { e.preventDefault(); const amt = parseMoneyRange(pay.amount)?.low; if (!amt) return void toast.error("Enter an amount like 30K."); run("pay", async () => { const r = await addPayment(deal.id, { kind: pay.kind, amountInr: amt, status: "expected", dueOn: pay.due ? parseDay(pay.due) : null }); if (r.ok) { setAdding(false); setPay({ kind: "advance", amount: "", due: "" }); } return r; }); }} className="mt-2 flex flex-wrap gap-2">
            <select aria-label="Kind" value={pay.kind} onChange={(e) => setPay({ ...pay, kind: e.target.value as typeof pay.kind })} className="h-9 rounded-lg border border-border bg-white px-2 text-sm"><option value="advance">Advance</option><option value="balance">Balance</option><option value="full">Full</option></select>
            <input aria-label="Amount" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} placeholder="₹ 30K" className="h-9 w-24 rounded-lg border border-border px-2 text-sm outline-none focus:border-ink" />
            <input aria-label="Due" value={pay.due} onChange={(e) => setPay({ ...pay, due: e.target.value })} placeholder="due 19 Dec" className="h-9 w-28 rounded-lg border border-border px-2 text-sm outline-none focus:border-ink" />
            <button type="submit" className="h-9 rounded-lg bg-ink px-3 text-sm font-semibold text-white">Add</button>
          </form>
        )}
      </section>

      <section aria-label="Deliverables">
        <h3 className="mb-1.5 text-sm font-semibold text-ink">Deliverables</h3>
        <ul className="space-y-1">
          {deal.milestones.map((m) => (
            <li key={m.id} className="group flex items-center gap-2.5 py-1 text-sm">
              <button role="checkbox" aria-checked={m.done} aria-label={`${m.done ? "Reopen" : "Finish"} ${m.title}`} onClick={() => run("task", () => toggleMilestone(m.id))} className={cn("grid size-5 shrink-0 place-items-center rounded border-2 transition-colors", m.done ? "border-ink bg-ink text-white" : "border-[#b9bcc6] bg-white hover:border-ink")}>{m.done && <Check className="size-3.5" strokeWidth={3} />}</button>
              <span className={cn("flex-1", m.done && "text-muted-foreground line-through")}>{m.title}</span>
              {m.dueOn && <span className="text-muted-foreground">{fmtDay(m.dueOn, { weekday: true })}</span>}
              <button onClick={() => run("task", () => deleteMilestone(m.id))} aria-label={`Delete ${m.title}`} className="text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100 focus:opacity-100"><Trash2 className="size-3.5" /></button>
            </li>
          ))}
        </ul>
        <form onSubmit={(e) => { e.preventDefault(); if (!task.trim()) return; run("task", async () => { const r = await addMilestone(deal.id, task, taskDay ? parseDay(taskDay) : null); if (r.ok) { setTask(""); setTaskDay(""); } return r; }); }} className="mt-2 flex gap-2">
          <input aria-label="New deliverable" value={task} onChange={(e) => setTask(e.target.value)} placeholder="Add a step, e.g. Reel draft" className="h-9 min-w-0 flex-1 rounded-lg border border-border px-3 text-sm outline-none focus:border-ink" />
          <input aria-label="Due day" value={taskDay} onChange={(e) => setTaskDay(e.target.value)} placeholder="Tue" className="h-9 w-20 rounded-lg border border-border px-2 text-sm outline-none focus:border-ink" />
          <button type="submit" disabled={!task.trim()} aria-label="Add deliverable" className="grid size-9 place-items-center rounded-lg bg-ink text-white disabled:opacity-40"><Plus className="size-4" /></button>
        </form>
      </section>

      <Field label="Notes" value={deal.notes} onSave={(v) => edit({ notes: v })} placeholder="Anything worth remembering" />

      <section aria-label="Activity" className="rounded-xl bg-muted/70 p-4">
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">Activity</h3>
        {deal.events.length === 0 ? <p className="text-sm text-muted-foreground">Nothing yet.</p> : (
          <ul className="space-y-2 text-sm">{deal.events.slice(0, 12).map((e) => <li key={e.id}><span className="font-bold text-ink">{fmtDay(e.at.slice(0, 10))}</span> <span className="text-ink">· {e.text}</span></li>)}</ul>
        )}
      </section>

      <div className="flex gap-2">
        <button onClick={() => void script()} disabled={busy === "script"} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-ink text-sm font-semibold text-white disabled:opacity-60">{busy === "script" ? <><Loader2 className="size-4 animate-spin" />Writing…</> : "Write script for this"}</button>
        <button onClick={() => void invoice()} disabled={busy === "invoice" || deal.step === "lost"} className="inline-flex h-12 items-center gap-2 rounded-xl border border-border px-5 text-sm font-semibold hover:bg-accent disabled:opacity-50">{busy === "invoice" ? <Loader2 className="size-4 animate-spin" /> : <FileText className="size-4" />}Invoice</button>
      </div>
      {pending && <span className="sr-only" role="status">Saving…</span>}
      <p className="text-center text-xs text-muted-foreground"><span className="hidden lg:inline">Hold <kbd className="rounded bg-muted px-1.5 py-0.5 font-mono">Space</kbd></span><span className="lg:hidden">Tap the mic</span> and tell Goonj about this deal. <Link href="/deals?tab=payments" className="font-medium text-violet hover:underline">All payments</Link></p>
    </section>
  );
}
