/**
 * Plain answers to the questions creators ask about their deals ("kaunse
 * payments pending hain?", "is hafte kya due hai?"), from the deals themselves.
 * Pure. Returns null for anything else, which then goes to the model.
 */
import { daysUntil, fmtDay, formatFee, formatInr, formatInrShort } from "./money";
import { dealStats } from "./stats";
import { type DealView, STEP_LABELS, isOpen } from "./types";

const PENDING = /pending|baaki|awaiting|payment|paisa|paise|kitna aana|aane wala/i;
const DUE = /deadline|due|kab tak|is hafte|this week|aage kya|upcoming|kya karna hai|kal kya/i;
const FOLLOW = /follow ?up|reply|kisko|kisse baat|call karna/i;
const SUMMARY = /pipeline|kitne deals|summary|overall|sab deals|total|kaisa chal raha/i;

export function answerRules(question: string, deals: DealView[], now = new Date()): string[] | null {
  const q = question.toLowerCase();
  const lines: string[] = [];

  if (PENDING.test(q) && !DUE.test(q)) {
    const rows = deals.filter((d) => d.step !== "lost").flatMap((d) => d.payments.filter((p) => p.status !== "received").map((p) => ({ d, p })));
    if (rows.length === 0) return ["No payments are pending."];
    rows.sort((a, b) => (a.p.dueOn ?? "9999").localeCompare(b.p.dueOn ?? "9999"));
    for (const { d, p } of rows) {
      const late = p.dueOn && daysUntil(p.dueOn, now) < 0 ? " · overdue" : "";
      lines.push(`${d.brand}: ${formatInr(p.amountInr)} ${p.kind === "full" ? "" : `${p.kind} `}${p.status === "invoiced" ? `(invoice #${p.invoiceNo ?? "—"} sent)` : "(not invoiced yet)"}${p.dueOn ? ` · due ${fmtDay(p.dueOn, { weekday: true })}` : ""}${late}`.replace("  ", " "));
    }
    lines.push(`Total: ${formatInr(rows.reduce((s, r) => s + r.p.amountInr, 0))} across ${rows.length} payment${rows.length === 1 ? "" : "s"}.`);
    return lines;
  }
  if (DUE.test(q)) {
    const items: { on: string; text: string }[] = [];
    for (const d of deals.filter((x) => isOpen(x.step))) {
      for (const m of d.milestones.filter((x) => !x.done && x.dueOn)) items.push({ on: m.dueOn!, text: `${d.brand}: ${m.title}` });
      if (d.nextActionOn) items.push({ on: d.nextActionOn, text: `${d.brand}: ${d.nextAction || "next step"}` });
    }
    const soon = items.filter((i) => daysUntil(i.on, now) <= 14).sort((a, b) => a.on.localeCompare(b.on));
    if (soon.length === 0) return ["Nothing is due in the next two weeks."];
    return soon.map((i) => `${fmtDay(i.on, { weekday: true })}${daysUntil(i.on, now) < 0 ? " (overdue)" : ""} · ${i.text}`);
  }
  if (FOLLOW.test(q)) {
    const list = deals.filter((d) => isOpen(d.step) && d.nextAction);
    return list.length ? list.map((d) => `${d.brand}: ${d.nextAction}${d.nextActionOn ? ` · ${fmtDay(d.nextActionOn, { weekday: true })}` : ""}`) : ["No follow-ups are set."];
  }
  if (SUMMARY.test(q)) {
    const s = dealStats(deals, now);
    return [
      `${s.openPipeline.count} open deals worth ${formatInrShort(s.openPipeline.inr)}.`,
      `Confirmed this month: ${s.confirmedThisMonth.count} (${formatInrShort(s.confirmedThisMonth.inr)}).`,
      `Awaiting payment: ${formatInrShort(s.awaiting.inr)} across ${s.awaiting.count}.`,
      s.winRate.pct != null ? `Win rate, last 90 days: ${s.winRate.pct}% (${s.winRate.won} won, ${s.winRate.lost} lost).` : "No deals decided in the last 90 days yet.",
    ];
  }
  return null;
}

/** The deals as plain lines a model can read but not extend. */
export function dealsDigest(deals: DealView[]): string {
  return deals.map((d) => [
    `${d.brand}${d.title ? ` · ${d.title}` : ""}: ${STEP_LABELS[d.step]}, ${formatFee(d.feeInr, d.feeMaxInr)}${d.scope ? `, ${d.scope}` : ""}${d.nextAction ? `, next: ${d.nextAction}${d.nextActionOn ? ` ${d.nextActionOn}` : ""}` : ""}`,
    ...d.payments.map((p) => `  payment ${p.kind} ${p.amountInr} ${p.status}${p.dueOn ? ` due ${p.dueOn}` : ""}`),
    ...d.milestones.map((m) => `  task ${m.done ? "done" : "open"}: ${m.title}${m.dueOn ? ` ${m.dueOn}` : ""}`),
  ].join("\n")).join("\n");
}
