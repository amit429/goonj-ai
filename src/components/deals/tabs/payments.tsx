"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { FileText } from "lucide-react";
import { toast } from "sonner";
import { raiseInvoice, setPaymentStatus } from "@/actions/deals";
import { BrandAvatar, Empty } from "@/components/deals/bits";
import { DealsArt } from "@/components/deals/deals-art";
import { daysUntil, fmtDay, formatInr, formatInrShort } from "@/lib/deals/money";
import type { DealView, PaymentView } from "@/lib/deals/types";
import { cn } from "@/lib/utils";

type Row = { deal: DealView; p: PaymentView };
const currentMonth = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 7);

function Line({ row, actions }: { row: Row; actions?: React.ReactNode }) {
  const { deal: d, p } = row;
  const late = p.status !== "received" && p.dueOn && daysUntil(p.dueOn) < 0;
  return (
    <li className="flex flex-wrap items-center gap-3 border-t border-border px-4 py-3 first:border-t-0">
      <BrandAvatar brand={d.brand} className="size-8" />
      <div className="min-w-0 flex-1"><p className="truncate font-semibold text-ink">{d.brand}{d.title && <span className="font-normal text-muted-foreground"> · {d.title}</span>}</p><p className="text-xs text-muted-foreground">{p.kind}{p.invoiceNo ? ` · invoice #${p.invoiceNo}` : ""}{p.dueOn && p.status !== "received" ? ` · due ${fmtDay(p.dueOn, { weekday: true })}` : ""}{p.receivedOn ? ` · received ${fmtDay(p.receivedOn)}` : ""}</p></div>
      {late && <span className="rounded-md bg-destructive-soft px-2 py-0.5 text-xs font-semibold text-destructive">Overdue</span>}
      <span className={cn("rounded-md px-2 py-0.5 text-xs font-semibold", p.status === "received" ? "bg-lime-soft text-[#3f5a00]" : p.status === "invoiced" ? "bg-sky-soft text-sky" : "bg-orange-soft text-[#b4600f]")}>{p.status === "received" ? "Received" : p.status === "invoiced" ? "Invoiced" : "Not invoiced"}</span>
      <span className="w-24 text-right font-bold tabular-nums text-ink">{formatInr(p.amountInr)}</span>
      {actions}
    </li>
  );
}

export function PaymentsTab({ deals, onOpen }: { deals: DealView[]; onOpen: (id: string) => void }) {
  const router = useRouter();
  const [, start] = useTransition();
  const rows: Row[] = deals.filter((d) => d.step !== "lost").flatMap((d) => d.payments.map((p) => ({ deal: d, p })));
  const awaiting = rows.filter((r) => r.p.status !== "received").sort((a, b) => (a.p.dueOn ?? "9999").localeCompare(b.p.dueOn ?? "9999"));
  const received = rows.filter((r) => r.p.status === "received").sort((a, b) => (b.p.receivedOn ?? "").localeCompare(a.p.receivedOn ?? ""));
  const month = currentMonth();
  const overdue = awaiting.filter((r) => r.p.dueOn && daysUntil(r.p.dueOn) < 0);
  const sum = (l: Row[]) => l.reduce((s, r) => s + r.p.amountInr, 0);
  const thisMonth = received.filter((r) => r.p.receivedOn?.startsWith(month));
  const act = (fn: () => Promise<{ ok: boolean; error?: string }>) => start(async () => { const r = await fn(); if (!r.ok) toast.error(r.error ?? "That didn't work."); });

  if (rows.length === 0) return <div className="surface"><Empty art={<DealsArt />} title="No payments yet" body="When a deal is confirmed, say “advance 30K aa gaya” or raise an invoice from the deal. Money in and money due shows up here." /></div>;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Awaiting payment", formatInrShort(sum(awaiting)), `${awaiting.length} payment${awaiting.length === 1 ? "" : "s"}`], ["Overdue", formatInrShort(sum(overdue)), `${overdue.length} payment${overdue.length === 1 ? "" : "s"}`], ["Received this month", formatInrShort(sum(thisMonth)), `${thisMonth.length} payment${thisMonth.length === 1 ? "" : "s"}`], ["Received, all time", formatInrShort(sum(received)), `${received.length} payment${received.length === 1 ? "" : "s"}`]].map(([k, v, sub]) => (
          <div key={k} className="surface px-4 py-3"><p className="text-xs text-muted-foreground">{k}</p><p className={cn("mt-0.5 text-2xl font-bold tabular-nums text-ink", k === "Overdue" && overdue.length > 0 && "text-destructive")}>{v}</p><p className="text-xs text-muted-foreground">{sub}</p></div>
        ))}
      </div>
      <section className="surface overflow-hidden" aria-label="Awaiting payment">
        <h2 className="px-4 pt-4 font-semibold text-ink">Awaiting payment</h2>
        {awaiting.length === 0 ? <p className="px-4 pb-4 pt-2 text-sm text-muted-foreground">Nothing is waiting. Every payment you know of has arrived.</p> : (
          <ul className="mt-2">{awaiting.map((r) => (
            <Line key={r.p.id} row={r} actions={<span className="flex gap-1.5">
              {r.p.status === "expected" && <button onClick={() => act(async () => { const x = await raiseInvoice(r.deal.id); if (x.ok) router.push(`/deals/${r.deal.id}/invoice`); return x; })} className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-semibold hover:bg-accent"><FileText className="size-3.5" />Invoice</button>}
              <button onClick={() => act(() => setPaymentStatus(r.p.id, "received"))} aria-label={`Mark ${formatInr(r.p.amountInr)} from ${r.deal.brand} received`} className="rounded-lg bg-ink px-3 py-1 text-xs font-semibold text-white">Mark received</button>
              <button onClick={() => onOpen(r.deal.id)} className="rounded-lg px-2 py-1 text-xs font-medium text-violet hover:underline">Open</button>
            </span>} />
          ))}</ul>
        )}
      </section>
      <section className="surface overflow-hidden" aria-label="Received">
        <h2 className="px-4 pt-4 font-semibold text-ink">Received</h2>
        {received.length === 0 ? <p className="px-4 pb-4 pt-2 text-sm text-muted-foreground">Nothing received yet.</p> : <ul className="mt-2">{received.slice(0, 20).map((r) => <Line key={r.p.id} row={r} />)}</ul>}
      </section>
    </div>
  );
}
