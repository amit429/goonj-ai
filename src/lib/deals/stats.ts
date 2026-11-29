import { COLUMNS, type DealView, isOpen, isWon, type Step } from "./types";

export type Stats = {
  openPipeline: { inr: number; count: number };
  confirmedThisMonth: { inr: number; count: number };
  awaiting: { inr: number; count: number };
  winRate: { pct: number | null; won: number; lost: number };
  byColumn: Record<string, { count: number; inr: number }>;
};

const monthKey = (iso: string) => new Date(new Date(iso).getTime() + 5.5 * 3600_000).toISOString().slice(0, 7);
const feeOf = (d: Pick<DealView, "feeInr">) => d.feeInr ?? 0;

/** The four numbers across the top, and each column's total. Money counts only where a fee is known. */
export function dealStats(deals: DealView[], now = new Date()): Stats {
  const thisMonth = new Date(now.getTime() + 5.5 * 3600_000).toISOString().slice(0, 7);
  const since = now.getTime() - 90 * 86_400_000;
  const open = deals.filter((d) => isOpen(d.step));
  const confirmed = deals.filter((d) => d.confirmedAt && isWon(d.step) && monthKey(d.confirmedAt) === thisMonth);
  const unpaid = deals.flatMap((d) => d.payments.filter((p) => p.status !== "received" && d.step !== "lost" && (p.status === "invoiced" || d.step === "live" || d.step === "paid" || p.dueOn != null)));
  // Win rate: of the deals decided in the last 90 days, how many were won.
  const decidedWon = deals.filter((d) => d.confirmedAt && new Date(d.confirmedAt).getTime() >= since && isWon(d.step)).length;
  const decidedLost = deals.filter((d) => d.step === "lost" && d.closedAt && new Date(d.closedAt).getTime() >= since).length;
  const byColumn: Stats["byColumn"] = {};
  for (const c of COLUMNS) {
    const inCol = deals.filter((d) => (c.steps as Step[]).includes(d.step));
    byColumn[c.id] = { count: inCol.length, inr: inCol.reduce((s, d) => s + feeOf(d), 0) };
  }
  return {
    openPipeline: { inr: open.reduce((s, d) => s + feeOf(d), 0), count: open.length },
    confirmedThisMonth: { inr: confirmed.reduce((s, d) => s + feeOf(d), 0), count: confirmed.length },
    awaiting: { inr: unpaid.reduce((s, p) => s + p.amountInr, 0), count: unpaid.length },
    winRate: { pct: decidedWon + decidedLost > 0 ? Math.round((decidedWon / (decidedWon + decidedLost)) * 100) : null, won: decidedWon, lost: decidedLost },
    byColumn,
  };
}
