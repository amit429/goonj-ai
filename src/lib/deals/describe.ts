import { formatFee, formatInr, fmtDay } from "./money";
import { type DealRef, type Op, STEP_LABELS } from "./types";

/** Each change in plain words, for the review card. */
export function describeOps(ops: Op[], deals: DealRef[]): string[] {
  const brandOf = (id: string | null, fallback: string) => (id && deals.find((d) => d.id === id)?.brand) || fallback;
  const lines: string[] = [];
  for (const op of ops) {
    switch (op.t) {
      case "deal": {
        const f = op.fields;
        const bits = [
          f.title,
          f.scope,
          f.feeInr != null ? formatFee(f.feeInr, f.feeMaxInr ?? null) : null,
          f.step ? STEP_LABELS[f.step] : null,
          f.source ? `${f.source}${f.warmth ? ` · ${f.warmth}` : ""}` : f.warmth,
          f.usageRights ? `usage: ${f.usageRights}` : null,
          f.exclusivity ? `exclusivity: ${f.exclusivity}` : null,
          f.paymentTerms ? `payment: ${f.paymentTerms}` : null,
          f.nextAction ? `next: ${f.nextAction}${f.nextActionOn ? ` ${fmtDay(f.nextActionOn, { weekday: true })}` : ""}` : null,
          f.notes ? `note: ${f.notes.slice(0, 60)}` : null,
          op.contact ? `contact ${op.contact.name}${op.contact.role ? ` (${op.contact.role})` : ""}` : null,
        ].filter(Boolean);
        lines.push(op.dealId ? `${op.brand}: ${bits.join(" · ") || "updated"}` : `New deal · ${op.brand}${bits.length ? ` — ${bits.join(" · ")}` : ""}`);
        break;
      }
      case "payment": {
        const what = `${op.amountInr != null ? formatInr(op.amountInr) : "payment"}${op.kind ? ` ${op.kind}` : ""}`;
        const verb = op.status === "received" ? "received" : op.status === "invoiced" ? `invoiced${op.invoiceNo ? ` #${op.invoiceNo}` : ""}` : `expected${op.dueOn ? `, due ${fmtDay(op.dueOn, { weekday: true })}` : ""}`;
        lines.push(`${brandOf(op.dealId, "Deal")}: ${what} ${verb}`);
        break;
      }
      case "milestone":
        lines.push(`${brandOf(op.dealId, "Deal")}: ${op.action === "add" ? "add" : op.action === "done" ? "tick off" : "reopen"} “${op.title}”${op.dueOn ? ` · due ${fmtDay(op.dueOn, { weekday: true })}` : ""}`);
        break;
      case "contact":
        lines.push(`Contact: ${op.name}${op.role ? ` (${op.role})` : ""} · ${op.brand}${op.email ? ` · ${op.email}` : ""}${op.phone ? ` · ${op.phone}` : ""}`);
        break;
      case "note":
        lines.push(`${brandOf(op.dealId, "Deal")}: note — ${op.text.slice(0, 80)}`);
        break;
      case "lost":
        lines.push(`${brandOf(op.dealId, "Deal")}: lost${op.reason ? ` — ${op.reason}` : ""}`);
        break;
    }
  }
  return lines;
}
