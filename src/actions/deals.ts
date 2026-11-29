"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { formatFee, formatInr } from "@/lib/deals/money";
import { type PaymentKind, type PaymentStatus, type RateItem, type RateTerms, STEPS, STEP_LABELS, type Step, brandKeyOf, stepDates } from "@/lib/deals/types";
import { db } from "@/server/db";
import { applyProposal, undoProposal } from "@/server/deals/apply";
import { invoiceDeal } from "@/server/deals/invoice";
import { type ProposalResult, createProposal } from "@/server/deals/proposals";
import { dayDate } from "@/server/deals/queries";
import { getCurrentUser } from "@/server/session";
import { generateScriptFor } from "./ideas";

type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });
const uuid = z.string().uuid();
const touch = () => revalidatePath("/deals");
const money = z.number().int().min(1).max(100_000_000);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

async function me() {
  return getCurrentUser();
}
const ownDeal = (userId: string, id: string) => db.deal.findFirst({ where: { id: uuid.parse(id), userId } });

// ─── Voice: say it, check it, apply it ──────────────────────────────────────

/** Understands something said about deals. Nothing changes until it is confirmed. */
export async function proposeDeals(text: string, scopeDealId?: string | null): Promise<{ ok: true; result: ProposalResult } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  const said = z.string().trim().min(2).max(100_000).safeParse(text);
  if (!said.success) return fail("I didn't catch that.");
  try {
    return { ok: true, result: await createProposal(user.id, said.data, scopeDealId && uuid.safeParse(scopeDealId).success ? scopeDealId : null) };
  } catch (error) {
    console.error("[deals] propose failed", error);
    return fail("Couldn't read that just now. Try again.");
  }
}

export async function applyDealProposal(id: string): Promise<{ ok: true; lines: string[]; dealIds: string[]; warnings: string[]; proposalId: string } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  try {
    const r = await applyProposal(user.id, uuid.parse(id));
    touch();
    return r.ok ? { ...r, proposalId: id } : r;
  } catch (error) {
    console.error("[deals] apply failed", error);
    return fail("Couldn't save that. Nothing was changed. Try again.");
  }
}

export async function discardDealProposal(id: string): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  await db.dealProposal.updateMany({ where: { id: uuid.parse(id), userId: user.id, status: "pending" }, data: { status: "discarded" } });
  return { ok: true };
}

export async function undoDealProposal(id: string): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  try {
    const r = await undoProposal(user.id, uuid.parse(id));
    touch();
    return r;
  } catch (error) {
    console.error("[deals] undo failed", error);
    return fail("Couldn't undo that. Try again.");
  }
}

// ─── Deals by hand ──────────────────────────────────────────────────────────

const createInput = z.object({ brand: z.string().trim().min(1).max(80), title: z.string().trim().max(120).default(""), feeInr: money.nullable().default(null), feeMaxInr: money.nullable().default(null), scope: z.string().trim().max(160).default(""), step: z.enum(STEPS).default("lead") });
export async function createDeal(input: z.input<typeof createInput>): Promise<{ ok: true; id: string } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  const p = createInput.safeParse(input);
  if (!p.success) return fail("Give the deal a brand name.");
  const d = await db.deal.create({ data: { userId: user.id, brand: p.data.brand, brandKey: brandKeyOf(p.data.brand), title: p.data.title, feeInr: p.data.feeInr, feeMaxInr: p.data.feeMaxInr && p.data.feeInr && p.data.feeMaxInr > p.data.feeInr ? p.data.feeMaxInr : null, scope: p.data.scope, step: p.data.step, ...stepDates({ confirmedAt: null, closedAt: null, step: "lead" }, p.data.step) } });
  await db.dealEvent.create({ data: { dealId: d.id, userId: user.id, kind: "created", text: "Added" } });
  touch();
  return { ok: true, id: d.id };
}

export async function moveDeal(id: string, step: Step): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  z.enum(STEPS).parse(step);
  const d = await ownDeal(user.id, id);
  if (!d) return fail("That deal is gone.");
  if (d.step === step) return { ok: true };
  await db.deal.update({ where: { id: d.id }, data: { step, ...stepDates({ confirmedAt: d.confirmedAt, closedAt: d.closedAt, step: d.step as Step }, step) } });
  await db.dealEvent.create({ data: { dealId: d.id, userId: user.id, kind: "stage", text: `Moved to ${STEP_LABELS[step]}` } });
  touch();
  return { ok: true };
}

const patchSchema = z.object({
  title: z.string().trim().max(120), feeInr: money.nullable(), feeMaxInr: money.nullable(), scope: z.string().trim().max(160), source: z.enum(["", "inbound", "outbound", "referral"]), warmth: z.enum(["", "cold", "warm", "hot"]),
  usageRights: z.string().trim().max(200), exclusivity: z.string().trim().max(200), paymentTerms: z.string().trim().max(200), nextAction: z.string().trim().max(160), nextActionOn: day.nullable(), notes: z.string().trim().max(4000), brand: z.string().trim().min(1).max(80),
}).partial();
const LABELS: Record<string, string> = { title: "Name", feeInr: "Fee", scope: "Scope", source: "Source", warmth: "Warmth", usageRights: "Usage rights", exclusivity: "Exclusivity", paymentTerms: "Payment terms", nextAction: "Next action", nextActionOn: "Next action date", notes: "Notes", brand: "Brand" };

export async function updateDeal(id: string, patch: z.input<typeof patchSchema>): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  const p = patchSchema.safeParse(patch);
  if (!p.success) return fail("That value isn't valid.");
  const d = await ownDeal(user.id, id);
  if (!d) return fail("That deal is gone.");
  const { nextActionOn, brand, ...rest } = p.data;
  await db.deal.update({ where: { id: d.id }, data: { ...rest, ...(brand && { brand, brandKey: brandKeyOf(brand) }), ...(nextActionOn !== undefined && { nextActionOn: dayDate(nextActionOn) }) } });
  const changed = Object.keys(p.data).map((k) => LABELS[k] ?? k);
  const fee = p.data.feeInr !== undefined ? ` (${formatFee(p.data.feeInr ?? null, p.data.feeMaxInr ?? d.feeMaxInr)})` : "";
  await db.dealEvent.create({ data: { dealId: d.id, userId: user.id, kind: "detail", text: `Edited ${changed.join(", ")}${fee}` } });
  touch();
  return { ok: true };
}

export async function deleteDeal(id: string): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  await db.deal.deleteMany({ where: { id: uuid.parse(id), userId: user.id } });
  touch();
  return { ok: true };
}

// ─── Milestones and payments ────────────────────────────────────────────────

export async function addMilestone(dealId: string, title: string, dueOn: string | null): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  const t = z.string().trim().min(1).max(140).safeParse(title);
  if (!t.success) return fail("Write what needs doing.");
  const d = await ownDeal(user.id, dealId);
  if (!d) return fail("That deal is gone.");
  const n = await db.dealMilestone.count({ where: { dealId: d.id } });
  await db.dealMilestone.create({ data: { dealId: d.id, title: t.data, dueOn: dueOn ? dayDate(day.parse(dueOn)) : null, position: n } });
  await db.dealEvent.create({ data: { dealId: d.id, userId: user.id, kind: "milestone", text: `Added: ${t.data}` } });
  touch();
  return { ok: true };
}

export async function toggleMilestone(id: string): Promise<{ ok: true; done: boolean } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  const m = await db.dealMilestone.findFirst({ where: { id: uuid.parse(id), deal: { userId: user.id } } });
  if (!m) return fail("That task is gone.");
  const done = !m.done;
  await db.dealMilestone.update({ where: { id: m.id }, data: { done, doneOn: done ? dayDate(new Date().toISOString().slice(0, 10)) : null } });
  await db.dealEvent.create({ data: { dealId: m.dealId, userId: user.id, kind: "milestone", text: `${done ? "Done" : "Reopened"}: ${m.title}` } });
  touch();
  return { ok: true, done };
}

export async function deleteMilestone(id: string): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  await db.dealMilestone.deleteMany({ where: { id: uuid.parse(id), deal: { userId: user.id } } });
  touch();
  return { ok: true };
}

export async function addPayment(dealId: string, input: { kind: PaymentKind; amountInr: number; status: PaymentStatus; dueOn: string | null }): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  const p = z.object({ kind: z.enum(["advance", "balance", "full"]), amountInr: money, status: z.enum(["expected", "invoiced", "received"]), dueOn: day.nullable() }).safeParse(input);
  if (!p.success) return fail("Enter an amount in rupees.");
  const d = await ownDeal(user.id, dealId);
  if (!d) return fail("That deal is gone.");
  const today = dayDate(new Date().toISOString().slice(0, 10));
  await db.dealPayment.create({ data: { dealId: d.id, kind: p.data.kind, amountInr: p.data.amountInr, status: p.data.status, dueOn: dayDate(p.data.dueOn), ...(p.data.status === "received" && { receivedOn: today }) } });
  await db.dealEvent.create({ data: { dealId: d.id, userId: user.id, kind: "payment", text: `${formatInr(p.data.amountInr)} ${p.data.kind} ${p.data.status}` } });
  touch();
  return { ok: true };
}

export async function setPaymentStatus(id: string, status: PaymentStatus): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  z.enum(["expected", "invoiced", "received"]).parse(status);
  const p = await db.dealPayment.findFirst({ where: { id: uuid.parse(id), deal: { userId: user.id } } });
  if (!p) return fail("That payment is gone.");
  const today = dayDate(new Date().toISOString().slice(0, 10));
  await db.dealPayment.update({ where: { id: p.id }, data: { status, receivedOn: status === "received" ? today : null, ...(status === "invoiced" && !p.invoicedOn && { invoicedOn: today }) } });
  await db.dealEvent.create({ data: { dealId: p.dealId, userId: user.id, kind: "payment", text: `${formatInr(p.amountInr)} ${p.kind === "full" ? "" : `${p.kind} `}marked ${status}`.replace("  ", " ") } });
  touch();
  return { ok: true };
}

export async function deletePayment(id: string): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  await db.dealPayment.deleteMany({ where: { id: uuid.parse(id), deal: { userId: user.id } } });
  touch();
  return { ok: true };
}

export async function raiseInvoice(dealId: string): Promise<{ ok: true; invoiceNo: string; amountInr: number } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  const r = await invoiceDeal(user.id, uuid.parse(dealId));
  touch();
  return r;
}

// ─── Contacts ───────────────────────────────────────────────────────────────

const contactSchema = z.object({ name: z.string().trim().min(1).max(80), brand: z.string().trim().min(1).max(80), role: z.string().trim().max(60).default(""), email: z.string().trim().max(120).default(""), phone: z.string().trim().max(40).default(""), handle: z.string().trim().max(60).default(""), notes: z.string().trim().max(1000).default("") });
export async function saveContact(input: z.input<typeof contactSchema>, id?: string): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  const p = contactSchema.safeParse(input);
  if (!p.success) return fail("A contact needs a name and a brand.");
  const data = { ...p.data, brandKey: brandKeyOf(p.data.brand) };
  try {
    if (id) await db.dealContact.updateMany({ where: { id: uuid.parse(id), userId: user.id }, data });
    else await db.dealContact.upsert({ where: { userId_brandKey_name: { userId: user.id, brandKey: data.brandKey, name: data.name } }, create: { userId: user.id, ...data }, update: data });
  } catch {
    return fail("That contact already exists.");
  }
  touch();
  return { ok: true };
}

export async function deleteContact(id: string): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  await db.dealContact.deleteMany({ where: { id: uuid.parse(id), userId: user.id } });
  touch();
  return { ok: true };
}

// ─── Rate card ──────────────────────────────────────────────────────────────

const rateSchema = z.object({
  items: z.array(z.object({ id: z.string().max(40), label: z.string().trim().min(1).max(80), feeInr: money.nullable(), note: z.string().trim().max(200).default("") })).max(30),
  terms: z.object({ usagePct: z.number().min(0).max(500).nullable(), exclusivityPct: z.number().min(0).max(500).nullable(), validUntil: day.nullable(), notes: z.string().trim().max(1000) }),
});
export async function saveRateCard(items: RateItem[], terms: RateTerms): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  const p = rateSchema.safeParse({ items, terms });
  if (!p.success) return fail("Check the amounts: rupees as whole numbers.");
  await db.rateCard.upsert({ where: { userId: user.id }, create: { userId: user.id, items: p.data.items, terms: p.data.terms }, update: { items: p.data.items, terms: p.data.terms } });
  touch();
  return { ok: true };
}

// ─── Scripts ────────────────────────────────────────────────────────────────

/** "Write script for this": an idea made from the deal, then a script for it. */
export async function scriptForDeal(dealId: string): Promise<{ ok: true; ideaId: string } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  const d = await db.deal.findFirst({ where: { id: uuid.parse(dealId), userId: user.id }, include: { milestones: true } });
  if (!d) return fail("That deal is gone.");
  const why = [`Sponsored content for ${d.brand}${d.title ? ` (${d.title})` : ""}.`, d.scope && `Deliverables: ${d.scope}.`, d.usageRights && `Usage rights: ${d.usageRights}.`, d.exclusivity && `Exclusivity: ${d.exclusivity}.`, d.notes && `Notes: ${d.notes.slice(0, 300)}`, "Make it genuinely useful to the audience first; the brand fits in naturally. Follow the creator's own style."].filter(Boolean).join(" ");
  let id = d.ideaId;
  if (!id || !(await db.idea.findFirst({ where: { id, userId: user.id }, select: { id: true } }))) {
    const idea = await db.idea.create({ data: { userId: user.id, title: `Sponsored: ${d.brand}${d.title ? ` · ${d.title}` : ""}`.slice(0, 140), hook: "", format: d.scope || "Reel", pillar: "", effort: "Medium effort", why, origin: "deal" } });
    id = idea.id;
    await db.deal.update({ where: { id: d.id }, data: { ideaId: id } });
  }
  const lang = user.preferredLang === "hindi" ? "hindi" : user.preferredLang === "english" ? "english" : "hinglish";
  const r = await generateScriptFor(id, { durationS: 30, lang });
  if (!r.ok) return r;
  await db.dealEvent.create({ data: { dealId: d.id, userId: user.id, kind: "detail", text: "Script written" } });
  touch();
  return { ok: true, ideaId: id };
}
