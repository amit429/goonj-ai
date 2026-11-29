/**
 * Matching what was said to real deals. The model (or the rules) says "boAt
 * payment aa gaya"; this decides which deal that is, whether a deal is new,
 * and when it must ask instead of guessing. Pure.
 */
import { type DealFields, type DealRef, EMPTY_FIELDS, isOpen, type Op, type PaymentKind, type RawOp, STEPS, brandKeyOf } from "./types";

const DAY = /^20\d\d-\d{2}-\d{2}$/;
const day = (v: string | null | undefined) => (v && DAY.test(v) && v >= "2020-01-01" ? v : null);
const money = (n: number | null | undefined) => (typeof n === "number" && Number.isFinite(n) && n > 0 && n <= 100_000_000 ? Math.round(n) : null);
const text = (v: string | null | undefined, max = 200) => (v && v.trim() ? v.trim().slice(0, max) : null);

/** Fields cleaned up: valid steps, sane money, real dates. Anything off becomes "not mentioned". */
export function cleanFields(f: Partial<DealFields>): Partial<DealFields> {
  const out: Partial<DealFields> = {};
  const set = <K extends keyof DealFields>(k: K, v: DealFields[K]) => { if (v != null) out[k] = v; };
  set("title", text(f.title, 120));
  set("step", f.step && (STEPS as readonly string[]).includes(f.step) ? f.step : null);
  set("feeInr", money(f.feeInr));
  set("feeMaxInr", money(f.feeMaxInr));
  set("scope", text(f.scope, 160));
  set("source", f.source && ["inbound", "outbound", "referral"].includes(f.source) ? f.source : null);
  set("warmth", f.warmth && ["cold", "warm", "hot"].includes(f.warmth) ? f.warmth : null);
  set("usageRights", text(f.usageRights, 200));
  set("exclusivity", text(f.exclusivity, 200));
  set("paymentTerms", text(f.paymentTerms, 200));
  set("nextAction", text(f.nextAction, 160));
  set("nextActionOn", day(f.nextActionOn));
  set("notes", text(f.notes, 1000));
  if (out.feeInr != null && out.feeMaxInr != null && out.feeMaxInr <= out.feeInr) delete out.feeMaxInr;
  return out;
}

/** Deals that a brand name could mean: same brand key, or one contains the other (3+ letters). */
export function matchBrand(deals: DealRef[], brand: string): DealRef[] {
  const key = brandKeyOf(brand);
  if (key.length < 2) return [];
  const exact = deals.filter((d) => d.brandKey === key);
  if (exact.length) return exact;
  return key.length >= 3 ? deals.filter((d) => d.brandKey.length >= 3 && (d.brandKey.includes(key) || key.includes(d.brandKey))) : [];
}

export type Resolved = { ops: Op[]; clarify: string | null; questions: string[] };

/** The placeholder id for a deal that will be created by an earlier change in the same proposal. */
export const newId = (brandKey: string) => `new:${brandKey}`;
export const isNewId = (id: string) => id.startsWith("new:");

/**
 * `openDealId` is the deal being looked at. It is only the answer for something said
 * that names no brand ("advance aa gaya"); a brand that is named always wins.
 */
export function resolveOps(raw: RawOp[], deals: DealRef[], openDealId: string | null): Resolved {
  const ops: Op[] = [];
  const questions: string[] = [];
  let clarify: string | null = null;
  const creating = new Set<string>(); // brand keys of deals this proposal will create
  const ask = (q: string) => { clarify ??= q; };

  /** The deal a change is about: the one being looked at, a "D3" reference, or a brand. */
  const target = (r: RawOp, forCreate = false): { id: string | null; brand: string } | null => {
    if (r.dealRef) { const d = deals.find((x) => x.ref.toLowerCase() === r.dealRef!.toLowerCase()); if (d) return { id: d.id, brand: d.brand }; }
    if (!r.brand) { const d = openDealId ? deals.find((x) => x.id === openDealId) : null; return d ? { id: d.id, brand: d.brand } : null; }
    const key = brandKeyOf(r.brand);
    if (creating.has(key)) return { id: newId(key), brand: r.brand };
    const found = matchBrand(deals, r.brand);
    const open = found.filter((d) => isOpen(d.step));
    if (open.length === 1) return { id: open[0].id, brand: open[0].brand };
    if (open.length > 1) { ask(`Which ${r.brand} deal: ${open.map((d) => d.title || `${d.brand} (${d.step})`).join(" or ")}?`); return null; }
    if (found.length && !forCreate) return { id: found[0].id, brand: found[0].brand }; // an old deal: payments still arrive
    return forCreate ? { id: null, brand: r.brand } : null;
  };

  for (const r of raw.slice(0, 30)) {
    if (r.type === "question") { if (r.question) questions.push(r.question); continue; }
    const fields = cleanFields(r.fields ?? {});

    if (r.type === "deal") {
      const t = target(r, true);
      const brand = t?.brand ?? r.brand;
      if (!brand) { ask("Which brand is this deal with?"); continue; }
      const contact = r.contactName ? { name: r.contactName.trim().slice(0, 80), role: text(r.contactRole, 60) } : null;
      // "Create" for a brand that already has an open deal updates it instead of duplicating it.
      const existing = t?.id ?? null;
      if (!existing) creating.add(brandKeyOf(brand));
      ops.push({ t: "deal", dealId: existing, brand, fields: existing ? fields : { step: "lead", ...fields }, contact });
      continue;
    }

    const t = target(r);
    if (r.type === "contact") {
      const name = text(r.contactName, 80);
      const brand = t?.brand ?? r.brand;
      if (!name || !brand) { ask("Whose contact is this, and at which brand?"); continue; }
      ops.push({ t: "contact", dealId: t?.id && !isNewIdOrNull(t.id) ? t.id : t?.id ?? null, brand, name, role: text(r.contactRole, 60), email: text(r.email, 120), phone: text(r.phone, 40), handle: text(r.handle, 60), notes: text(r.text, 400) });
      continue;
    }
    if (!t || !t.id) { if (!clarify) ask(r.brand ? `I couldn't find a deal with ${r.brand}. Should I add it as a new deal?` : "Which deal is this about?"); continue; }

    if (r.type === "payment") {
      ops.push({ t: "payment", dealId: t.id, kind: (r.payKind as PaymentKind | null) ?? null, amountInr: money(r.amount), status: r.payStatus ?? "received", invoiceNo: text(r.invoiceNo, 30), dueOn: day(r.dueOn), on: day(r.onDate) });
    } else if (r.type === "milestone") {
      const title = text(r.milestone, 140);
      if (!title) { ask(`What should I add or tick off for ${t.brand}?`); continue; }
      ops.push({ t: "milestone", dealId: t.id, action: r.milestoneAction ?? "add", title, dueOn: day(r.dueOn) });
    } else if (r.type === "note") {
      const note = text(r.text, 1000);
      if (note) ops.push({ t: "note", dealId: t.id, text: note });
    } else if (r.type === "lost") {
      ops.push({ t: "lost", dealId: t.id, reason: text(r.text, 300) ?? "" });
    }
  }
  return { ops, clarify, questions };
}

const isNewIdOrNull = (id: string | null) => id == null || isNewId(id);
export { EMPTY_FIELDS };
