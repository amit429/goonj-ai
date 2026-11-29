import { daysUntil, fmtDay, formatFee } from "./money";
import { type DealView, type Step } from "./types";

/** The line at the foot of a board card: what is happening next, or how it ended. */
export function cardNote(d: DealView, now = new Date()): { text: string; tone: "warn" | "good" | "muted" } {
  if (d.step === "paid") return { text: `paid ${fmtDay(d.closedAt?.slice(0, 10) ?? null) || ""}`.trim(), tone: "good" };
  if (d.nextAction && d.nextActionOn) {
    const left = daysUntil(d.nextActionOn, now);
    return { text: `${d.nextAction} ${fmtDay(d.nextActionOn, { weekday: true }).split(",")[0]}`, tone: left <= 3 ? "warn" : "muted" };
  }
  const next = d.milestones.filter((m) => !m.done && m.dueOn).sort((a, b) => a.dueOn!.localeCompare(b.dueOn!))[0];
  if (next) return { text: `${next.title.split(" ")[0].toLowerCase()} ${fmtDay(next.dueOn, { weekday: true }).split(",")[0]}`, tone: daysUntil(next.dueOn!, now) <= 3 ? "warn" : "muted" };
  if (d.nextAction) return { text: d.nextAction, tone: "muted" };
  if (d.step === "live" && d.payments.some((p) => p.status === "invoiced")) return { text: "invoice sent", tone: "muted" };
  if (d.step === "lead") {
    const days = Math.floor((now.getTime() - new Date(d.updatedAt).getTime()) / 86_400_000);
    return { text: days < 2 ? "new" : `${days}d ago`, tone: days >= 5 ? "warn" : "muted" };
  }
  return { text: "", tone: "muted" };
}

export const feeText = (d: Pick<DealView, "feeInr" | "feeMaxInr">) => (d.feeInr == null ? "—" : formatFee(d.feeInr, d.feeMaxInr));

/** "50% advance received": how much of the fee is in, from the payments. */
export function paidSummary(d: DealView): string {
  const received = d.payments.filter((p) => p.status === "received").reduce((s, p) => s + p.amountInr, 0);
  if (received === 0) return "";
  if (d.feeInr && received < d.feeInr) return `${Math.round((received / d.feeInr) * 100)}% received`;
  return "fully received";
}

const PALETTE = ["bg-[#3b9a52]", "bg-[#d1457c]", "bg-[#2563d8]", "bg-[#0b0b0f]", "bg-[#2e86a6]", "bg-[#b4451f]", "bg-[#7c3aed]", "bg-[#b0701f]", "bg-[#0f766e]"];
export const avatarColor = (brand: string) => PALETTE[[...brand.toLowerCase()].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length];
export const initialsOf = (brand: string) => {
  const words = brand.replace(/[^A-Za-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : brand.replace(/[^A-Za-z0-9]/g, "").slice(0, 2)).toUpperCase() || "?";
};

// ─── The phone's deal cards ─────────────────────────────────────────────────

const BASE: Record<Step, number> = { lead: 0.06, talks: 0.18, confirmed: 0.3, draft: 0.3, live: 1, paid: 1, lost: 0 };
const CAP: Record<Step, number> = { lead: 0.06, talks: 0.18, confirmed: 0.85, draft: 0.85, live: 1, paid: 1, lost: 0 };

/** How far along a deal is, 0 to 1: its stage, and the deliverables ticked off inside it. */
export function dealProgress(d: DealView): number {
  const total = d.milestones.length;
  const done = d.milestones.filter((m) => m.done).length;
  const frac = total ? done / total : 0;
  return Math.min(1, BASE[d.step] + (CAP[d.step] - BASE[d.step]) * frac);
}

const earliestOpen = (d: DealView) => d.milestones.filter((m) => !m.done && m.dueOn).sort((a, b) => a.dueOn!.localeCompare(b.dueOn!))[0];

/** "Next: draft 1 · 8 Dec": the one thing to do next, in the card's bottom-left. */
export function nextLine(d: DealView): string {
  if (d.step === "paid") return d.closedAt ? `Paid ${fmtDay(d.closedAt.slice(0, 10))}` : "Paid";
  const m = earliestOpen(d);
  if (m) return `Next: ${m.title.toLowerCase()} · ${fmtDay(m.dueOn)}`;
  if (d.nextAction) return `Next: ${d.nextAction}${d.nextActionOn ? ` · ${fmtDay(d.nextActionOn)}` : ""}`;
  const invoiced = d.payments.find((p) => p.status === "invoiced" && p.invoicedOn);
  if (invoiced) return `Invoice sent ${fmtDay(invoiced.invoicedOn)}`;
  return d.step === "lead" ? "New lead" : "No next step yet";
}

/** The card's bottom-right: when it is due, or that you are waiting for money. */
export function dueLabel(d: DealView, now = new Date()): { text: string; tone: "warn" | "good" | "muted" } {
  if (d.step === "paid") return { text: "Paid", tone: "good" };
  if (d.payments.some((p) => p.status !== "received") && (d.step === "live" || d.payments.some((p) => p.status === "invoiced"))) return { text: "Unpaid", tone: "warn" };
  const m = earliestOpen(d);
  if (m) return { text: `Due ${fmtDay(m.dueOn)}`, tone: daysUntil(m.dueOn!, now) <= 3 ? "warn" : "muted" };
  if (d.nextActionOn) return { text: fmtDay(d.nextActionOn), tone: daysUntil(d.nextActionOn, now) <= 3 ? "warn" : "muted" };
  return { text: "", tone: "muted" };
}
