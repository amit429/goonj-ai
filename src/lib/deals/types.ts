/** Brand deals: shared types. Pure; no server code. */

export const STEPS = ["lead", "talks", "confirmed", "draft", "live", "paid", "lost"] as const;
export type Step = (typeof STEPS)[number];
export const STEP_LABELS: Record<Step, string> = { lead: "Lead", talks: "Talks", confirmed: "Confirmed", draft: "Draft", live: "Live", paid: "Paid", lost: "Lost" };
/** The progress bar in a deal: six steps, in order. */
export const PROGRESS_STEPS: Step[] = ["lead", "talks", "confirmed", "draft", "live", "paid"];

export const COLUMNS = [
  { id: "lead", label: "Lead", steps: ["lead"] as Step[], dot: "bg-[#8a8d99]" },
  { id: "negotiating", label: "Negotiating", steps: ["talks"] as Step[], dot: "bg-orange" },
  { id: "production", label: "In production", steps: ["confirmed", "draft"] as Step[], dot: "bg-violet" },
  { id: "live", label: "Live", steps: ["live"] as Step[], dot: "bg-sky" },
  { id: "paid", label: "Paid", steps: ["paid"] as Step[], dot: "bg-[#2f9e57]" },
] as const;
export type ColumnId = (typeof COLUMNS)[number]["id"];

export const columnOf = (step: Step): ColumnId | null => COLUMNS.find((c) => c.steps.includes(step))?.id ?? null;

/** Dropping a deal in a column: keep its step if it already belongs there, else the column's first step. */
export const stepForColumn = (col: ColumnId, current: Step): Step => {
  const c = COLUMNS.find((x) => x.id === col)!;
  return c.steps.includes(current) ? current : c.steps[0];
};

/** A deal still being worked: not paid, not lost. */
export const isOpen = (s: Step) => s !== "paid" && s !== "lost";
/** A deal that has been agreed (or is past that). */
export const isWon = (s: Step) => s === "confirmed" || s === "draft" || s === "live" || s === "paid";

export type PaymentKind = "advance" | "balance" | "full";
export type PaymentStatus = "expected" | "invoiced" | "received";

export type MilestoneView = { id: string; title: string; dueOn: string | null; done: boolean; doneOn: string | null };
export type PaymentView = { id: string; kind: PaymentKind; amountInr: number; status: PaymentStatus; invoiceNo: string | null; invoicedOn: string | null; dueOn: string | null; receivedOn: string | null };
export type EventView = { id: string; at: string; kind: string; text: string; said: string | null };
export type ContactBrief = { id: string; name: string; role: string };

export type DealView = {
  id: string;
  brand: string;
  title: string;
  step: Step;
  feeInr: number | null;
  feeMaxInr: number | null;
  scope: string;
  source: string;
  warmth: string;
  contact: ContactBrief | null;
  usageRights: string;
  exclusivity: string;
  paymentTerms: string;
  nextAction: string;
  nextActionOn: string | null;
  notes: string;
  ideaId: string | null;
  confirmedAt: string | null;
  closedAt: string | null;
  lostReason: string;
  createdAt: string;
  updatedAt: string;
  milestones: MilestoneView[];
  payments: PaymentView[];
  events: EventView[];
};

export type ContactView = { id: string; name: string; brand: string; role: string; email: string; phone: string; handle: string; notes: string; lastContactOn: string | null; deals: { id: string; title: string; step: Step }[] };
export type RateItem = { id: string; label: string; feeInr: number | null; note: string };
export type RateTerms = { usagePct: number | null; exclusivityPct: number | null; validUntil: string | null; notes: string };

/** Fields a deal can carry; null means "not mentioned". */
export type DealFields = {
  title: string | null;
  step: Step | null;
  feeInr: number | null;
  feeMaxInr: number | null;
  scope: string | null;
  source: string | null;
  warmth: string | null;
  usageRights: string | null;
  exclusivity: string | null;
  paymentTerms: string | null;
  nextAction: string | null;
  nextActionOn: string | null;
  notes: string | null;
};
export const EMPTY_FIELDS: DealFields = { title: null, step: null, feeInr: null, feeMaxInr: null, scope: null, source: null, warmth: null, usageRights: null, exclusivity: null, paymentTerms: null, nextAction: null, nextActionOn: null, notes: null };

/** One change, resolved to a real deal (or to "a new deal"). */
export type Op =
  | { t: "deal"; dealId: string | null; brand: string; fields: Partial<DealFields>; contact: { name: string; role: string | null } | null }
  | { t: "payment"; dealId: string; kind: PaymentKind | null; amountInr: number | null; status: PaymentStatus; invoiceNo: string | null; dueOn: string | null; on: string | null }
  | { t: "milestone"; dealId: string; action: "add" | "done" | "undone"; title: string; dueOn: string | null }
  | { t: "contact"; dealId: string | null; brand: string; name: string; role: string | null; email: string | null; phone: string | null; handle: string | null; notes: string | null }
  | { t: "note"; dealId: string; text: string }
  | { t: "lost"; dealId: string; reason: string };

/** What the model (or the rules) says, before it is matched to real deals. */
export type RawOp = {
  type: "deal" | "payment" | "milestone" | "contact" | "note" | "lost" | "question";
  brand: string | null;
  /** "D3" for a deal in the list given, else null */
  dealRef: string | null;
  /** For type deal: true when this is a deal not in the list */
  create: boolean;
  fields: Partial<DealFields>;
  contactName: string | null;
  contactRole: string | null;
  email: string | null;
  phone: string | null;
  handle: string | null;
  payKind: PaymentKind | null;
  amount: number | null;
  payStatus: PaymentStatus | null;
  invoiceNo: string | null;
  dueOn: string | null;
  onDate: string | null;
  milestoneAction: "add" | "done" | "undone" | null;
  milestone: string | null;
  text: string | null;
  question: string | null;
};

export const brandKeyOf = (brand: string) => brand.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The deals the parser may refer to, with a short reference each ("D1"). */
export type DealRef = { id: string; ref: string; brand: string; brandKey: string; title: string; step: Step; feeInr: number | null };

export const newRawOp = (over: Partial<RawOp> & Pick<RawOp, "type">): RawOp => ({
  brand: null, dealRef: null, create: false, fields: {}, contactName: null, contactRole: null, email: null, phone: null, handle: null,
  payKind: null, amount: null, payStatus: null, invoiceNo: null, dueOn: null, onDate: null, milestoneAction: null, milestone: null, text: null, question: null, ...over,
});

/** What moving a deal to a step does to its dates: confirmed once it is agreed, closed once it is paid or lost. */
export function stepDates(before: { confirmedAt: Date | null; closedAt: Date | null; step: Step }, to: Step, now = new Date()): { confirmedAt?: Date; closedAt?: Date | null } {
  const out: { confirmedAt?: Date; closedAt?: Date | null } = {};
  if (isWon(to) && !before.confirmedAt) out.confirmedAt = now;
  if (to === "paid" || to === "lost") out.closedAt = now;
  else if (before.closedAt) out.closedAt = null;
  return out;
}
