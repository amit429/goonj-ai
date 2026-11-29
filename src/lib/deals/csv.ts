import { formatFee } from "./money";
import { type DealView, STEP_LABELS } from "./types";

const cell = (v: string | number | null | undefined) => {
  const s = v == null ? "" : String(v);
  // Quotes doubled, and anything that could be read as a formula is defused, as spreadsheets run those.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** All deals as a spreadsheet, one row per deal. */
export function dealsToCsv(deals: DealView[]): string {
  const head = ["Brand", "Deal", "Stage", "Scope", "Fee", "Contact", "Usage rights", "Exclusivity", "Payment terms", "Next action", "Next action date", "Paid so far (INR)", "Awaiting (INR)", "Confirmed on", "Updated"];
  const rows = deals.map((d) => [
    d.brand, d.title, STEP_LABELS[d.step], d.scope, formatFee(d.feeInr, d.feeMaxInr), d.contact?.name ?? "", d.usageRights, d.exclusivity, d.paymentTerms, d.nextAction, d.nextActionOn ?? "",
    d.payments.filter((p) => p.status === "received").reduce((s, p) => s + p.amountInr, 0), d.payments.filter((p) => p.status !== "received").reduce((s, p) => s + p.amountInr, 0),
    d.confirmedAt?.slice(0, 10) ?? "", d.updatedAt.slice(0, 10),
  ]);
  return [head, ...rows].map((r) => r.map(cell).join(",")).join("\n");
}
