import { emptyRateItems } from "@/lib/deals/rates";
import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { type ContactView, type DealRef, type DealView, type PaymentKind, type PaymentStatus, type RateItem, type RateTerms, type Step } from "@/lib/deals/types";
import { db } from "../db";

const key = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
const iso = (d: Date | null) => (d ? d.toISOString() : null);
/** A calendar day as the database's date type: midnight UTC of that day. */
export const dayDate = (k: string | null | undefined) => (k ? new Date(`${k}T00:00:00Z`) : null);

const deal = { contact: { select: { id: true, name: true, role: true } }, milestones: { orderBy: [{ position: "asc" as const }, { createdAt: "asc" as const }] }, payments: { orderBy: { createdAt: "asc" as const } }, events: { orderBy: { at: "desc" as const }, take: 40 } };
type Row = Prisma.DealGetPayload<{ include: typeof deal }>;

export function toDealView(d: Row): DealView {
  return {
    id: d.id, brand: d.brand, title: d.title, step: d.step as Step, feeInr: d.feeInr, feeMaxInr: d.feeMaxInr, scope: d.scope, source: d.source, warmth: d.warmth,
    contact: d.contact ? { id: d.contact.id, name: d.contact.name, role: d.contact.role } : null,
    usageRights: d.usageRights, exclusivity: d.exclusivity, paymentTerms: d.paymentTerms, nextAction: d.nextAction, nextActionOn: key(d.nextActionOn), notes: d.notes, ideaId: d.ideaId,
    confirmedAt: iso(d.confirmedAt), closedAt: iso(d.closedAt), lostReason: d.lostReason, createdAt: d.createdAt.toISOString(), updatedAt: d.updatedAt.toISOString(),
    milestones: d.milestones.map((m) => ({ id: m.id, title: m.title, dueOn: key(m.dueOn), done: m.done, doneOn: key(m.doneOn) })),
    payments: d.payments.map((p) => ({ id: p.id, kind: p.kind as PaymentKind, amountInr: p.amountInr, status: p.status as PaymentStatus, invoiceNo: p.invoiceNo, invoicedOn: key(p.invoicedOn), dueOn: key(p.dueOn), receivedOn: key(p.receivedOn) })),
    events: d.events.map((e) => ({ id: e.id, at: e.at.toISOString(), kind: e.kind, text: e.text, said: e.said })),
  };
}

export async function loadDeals(userId: string): Promise<DealView[]> {
  const rows = await db.deal.findMany({ where: { userId }, include: deal, orderBy: { updatedAt: "desc" } });
  return rows.map(toDealView);
}

export async function loadDeal(userId: string, id: string): Promise<DealView | null> {
  const row = await db.deal.findFirst({ where: { id, userId }, include: deal });
  return row ? toDealView(row) : null;
}

/** Short references the parser can use: D1, D2… */
export const refsOf = (deals: Pick<DealView, "id" | "brand" | "title" | "step" | "feeInr">[]): DealRef[] =>
  deals.map((d, i) => ({ id: d.id, ref: `D${i + 1}`, brand: d.brand, brandKey: d.brand.toLowerCase().replace(/[^a-z0-9]/g, ""), title: d.title, step: d.step, feeInr: d.feeInr }));

export async function loadContacts(userId: string): Promise<ContactView[]> {
  const rows = await db.dealContact.findMany({ where: { userId }, include: { deals: { select: { id: true, title: true, brand: true, step: true } } }, orderBy: [{ brand: "asc" }, { name: "asc" }] });
  return rows.map((c) => ({ id: c.id, name: c.name, brand: c.brand, role: c.role, email: c.email, phone: c.phone, handle: c.handle, notes: c.notes, lastContactOn: key(c.lastContactOn), deals: c.deals.map((d) => ({ id: d.id, title: d.title || d.brand, step: d.step as Step })) }));
}

export async function loadRateCard(userId: string): Promise<{ items: RateItem[]; terms: RateTerms }> {
  const r = await db.rateCard.findUnique({ where: { userId } });
  const terms = (r?.terms ?? {}) as Partial<RateTerms>;
  return { items: r && (r.items as RateItem[]).length > 0 ? (r.items as RateItem[]) : emptyRateItems(), terms: { usagePct: terms.usagePct ?? null, exclusivityPct: terms.exclusivityPct ?? null, validUntil: terms.validUntil ?? null, notes: terms.notes ?? "" } };
}
