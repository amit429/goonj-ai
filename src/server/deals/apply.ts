import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { describeOps } from "@/lib/deals/describe";
import { formatInr } from "@/lib/deals/money";
import { isNewId } from "@/lib/deals/resolve";
import { type DealRef, type Op, STEP_LABELS, type Step, brandKeyOf, isWon } from "@/lib/deals/types";
import { db } from "../db";
import { dayDate, refsOf } from "./queries";

type Tx = Prisma.TransactionClient;
type DealSnap = { id: string; deal: Record<string, unknown>; milestones: Record<string, unknown>[]; payments: Record<string, unknown>[] };
export type Snapshot = { updated: DealSnap[]; created: string[]; contacts: string[] };
const json = (v: unknown) => v as Prisma.InputJsonValue;
const today = () => new Date().toISOString().slice(0, 10);

/** The next invoice number for this creator: 001, 002, … */
export async function nextInvoiceNo(tx: Tx | typeof db, userId: string): Promise<string> {
  const rows = await tx.dealPayment.findMany({ where: { deal: { userId }, invoiceNo: { not: null } }, select: { invoiceNo: true } });
  const max = rows.reduce((m, r) => Math.max(m, parseInt((r.invoiceNo ?? "").replace(/\D/g, ""), 10) || 0), 0);
  return String(max + 1).padStart(3, "0");
}

async function snapshotDeal(tx: Tx, id: string): Promise<DealSnap | null> {
  const d = await tx.deal.findUnique({ where: { id }, include: { milestones: true, payments: true } });
  if (!d) return null;
  const { milestones, payments, ...deal } = d;
  return JSON.parse(JSON.stringify({ id, deal, milestones, payments }));
}

/**
 * Carries out a confirmed proposal in one go, writes each deal's activity log,
 * and keeps how things were so the whole thing can be undone together.
 */
export async function applyProposal(userId: string, proposalId: string): Promise<{ ok: true; lines: string[]; dealIds: string[]; warnings: string[] } | { ok: false; error: string }> {
  const proposal = await db.dealProposal.findFirst({ where: { id: proposalId, userId } });
  if (!proposal) return { ok: false, error: "That change is gone." };
  if (proposal.status !== "pending") return { ok: false, error: proposal.status === "applied" ? "That was already applied." : "That was discarded." };
  const ops = proposal.ops as Op[];
  const said = proposal.said;

  const result = await db.$transaction(async (tx) => {
    const snapshot: Snapshot = { updated: [], created: [], contacts: [] };
    const ids = new Map<string, string>(); // "new:brand" → created deal id
    const touched = new Set<string>();
    const warnings: string[] = [];
    const idOf = (id: string) => (isNewId(id) ? ids.get(id) ?? null : id);
    const event = (dealId: string, kind: string, text: string) => tx.dealEvent.create({ data: { dealId, userId, kind, text, said, batchId: proposalId } });
    const remember = async (id: string) => {
      if (snapshot.created.includes(id) || snapshot.updated.some((s) => s.id === id)) return;
      const s = await snapshotDeal(tx, id);
      if (s) snapshot.updated.push(s);
    };

    const upsertContact = async (brand: string, c: { name: string; role?: string | null; email?: string | null; phone?: string | null; handle?: string | null; notes?: string | null }) => {
      const brandKey = brandKeyOf(brand);
      const existing = await tx.dealContact.findUnique({ where: { userId_brandKey_name: { userId, brandKey, name: c.name } } });
      const data = { ...(c.role ? { role: c.role } : {}), ...(c.email ? { email: c.email } : {}), ...(c.phone ? { phone: c.phone } : {}), ...(c.handle ? { handle: c.handle } : {}), ...(c.notes ? { notes: c.notes } : {}), lastContactOn: dayDate(today()) };
      if (existing) return tx.dealContact.update({ where: { id: existing.id }, data });
      const made = await tx.dealContact.create({ data: { userId, brand, brandKey, name: c.name, ...data } });
      snapshot.contacts.push(made.id);
      return made;
    };

    for (const op of ops) {
      if (op.t === "deal") {
        const f = op.fields;
        const contact = op.contact ? await upsertContact(op.brand, op.contact) : null;
        const known = op.dealId ? idOf(op.dealId) : null;
        const data = {
          ...(f.title != null && { title: f.title }), ...(f.step != null && { step: f.step }), ...(f.feeInr != null && { feeInr: f.feeInr }), ...(f.feeMaxInr != null && { feeMaxInr: f.feeMaxInr }),
          ...(f.scope != null && { scope: f.scope }), ...(f.source != null && { source: f.source }), ...(f.warmth != null && { warmth: f.warmth }), ...(f.usageRights != null && { usageRights: f.usageRights }),
          ...(f.exclusivity != null && { exclusivity: f.exclusivity }), ...(f.paymentTerms != null && { paymentTerms: f.paymentTerms }), ...(f.nextAction != null && { nextAction: f.nextAction }),
          ...(f.nextActionOn != null && { nextActionOn: dayDate(f.nextActionOn) }), ...(contact && { contactId: contact.id }),
        };
        const summary = describeOps([op], []).map((l) => l.replace(/^[^:—]*[:—]\s*/, ""))[0];
        if (!known) {
          const step = (f.step ?? "lead") as Step;
          const made = await tx.deal.create({ data: { userId, brand: op.brand, brandKey: brandKeyOf(op.brand), ...data, step, notes: f.notes ?? "", ...(isWon(step) && { confirmedAt: new Date() }), ...(step === "paid" || step === "lost" ? { closedAt: new Date() } : {}) } });
          ids.set(`new:${brandKeyOf(op.brand)}`, made.id);
          snapshot.created.push(made.id);
          touched.add(made.id);
          await event(made.id, "created", said ? `Added by voice: “${said.slice(0, 160)}”` : `Added${summary ? `: ${summary}` : ""}`);
        } else {
          await remember(known);
          const before = await tx.deal.findUniqueOrThrow({ where: { id: known } });
          const stepChanged = f.step != null && f.step !== before.step;
          await tx.deal.update({
            where: { id: known },
            data: {
              ...data,
              ...(f.notes != null && { notes: before.notes ? `${before.notes}\n${f.notes}` : f.notes }),
              ...(stepChanged && f.step && isWon(f.step) && !before.confirmedAt ? { confirmedAt: new Date() } : {}),
              ...(stepChanged && (f.step === "paid" || f.step === "lost") ? { closedAt: new Date() } : {}),
              ...(stepChanged && f.step && f.step !== "paid" && f.step !== "lost" && before.closedAt ? { closedAt: null } : {}),
            },
          });
          touched.add(known);
          await event(known, stepChanged ? "stage" : "detail", stepChanged ? `Moved to ${STEP_LABELS[f.step as Step]}${summary && summary !== STEP_LABELS[f.step as Step] ? ` · ${summary}` : ""}` : `Updated: ${summary}`);
        }
      } else if (op.t === "payment") {
        const id = idOf(op.dealId);
        if (!id) continue;
        await remember(id);
        const d = await tx.deal.findUniqueOrThrow({ where: { id }, include: { payments: true } });
        const open = d.payments.filter((p) => p.status !== "received");
        const pick = (op.kind ? open.find((p) => p.kind === op.kind && (op.amountInr == null || p.amountInr === op.amountInr)) : null) ?? (op.amountInr != null ? open.find((p) => p.amountInr === op.amountInr) : null) ?? [...open].sort((a, b) => (a.status === "invoiced" ? -1 : 1) - (b.status === "invoiced" ? -1 : 1) || (a.dueOn?.getTime() ?? 9e15) - (b.dueOn?.getTime() ?? 9e15))[0];
        const on = op.on ?? today();
        if (op.status === "received") {
          const amount = op.amountInr ?? pick?.amountInr ?? d.feeInr;
          if (amount == null) { warnings.push(`${d.brand}: payment noted, but no amount is known. Add it on the deal.`); await event(id, "payment", "Payment received (amount not given)"); continue; }
          const kind = op.kind ?? pick?.kind ?? (d.feeInr && amount < d.feeInr ? "advance" : "full");
          if (pick && (op.amountInr == null || op.amountInr === pick.amountInr)) await tx.dealPayment.update({ where: { id: pick.id }, data: { status: "received", receivedOn: dayDate(on) } });
          else if (pick && op.amountInr != null) await tx.dealPayment.update({ where: { id: pick.id }, data: { status: "received", amountInr: op.amountInr, receivedOn: dayDate(on) } });
          else await tx.dealPayment.create({ data: { dealId: id, kind, amountInr: amount, status: "received", receivedOn: dayDate(on) } });
          await event(id, "payment", `${formatInr(amount)} ${kind === "full" ? "" : `${kind} `}received`.replace("  ", " "));
          // After an advance, what is left of the fee is expected next.
          const all = await tx.dealPayment.findMany({ where: { dealId: id } });
          const counted = all.reduce((s, p) => s + p.amountInr, 0);
          if (d.feeInr && counted < d.feeInr && !all.some((p) => p.status !== "received")) await tx.dealPayment.create({ data: { dealId: id, kind: "balance", amountInr: d.feeInr - counted, status: "expected" } });
          // Everything in, on a live deal: it is paid.
          const after = await tx.dealPayment.findMany({ where: { dealId: id } });
          if (d.step === "live" && after.length > 0 && after.every((p) => p.status === "received") && (!d.feeInr || after.reduce((s, p) => s + p.amountInr, 0) >= d.feeInr)) {
            await tx.deal.update({ where: { id }, data: { step: "paid", closedAt: new Date() } });
            await event(id, "stage", "Moved to Paid: every payment is in");
          }
        } else if (op.status === "invoiced") {
          const no = op.invoiceNo ?? pick?.invoiceNo ?? (await nextInvoiceNo(tx, userId));
          const amount = op.amountInr ?? pick?.amountInr ?? d.feeInr;
          if (amount == null) { warnings.push(`${d.brand}: no amount is known to invoice. Add the fee on the deal.`); continue; }
          if (pick) await tx.dealPayment.update({ where: { id: pick.id }, data: { status: "invoiced", invoiceNo: no, invoicedOn: dayDate(on), ...(op.dueOn && { dueOn: dayDate(op.dueOn) }) } });
          else await tx.dealPayment.create({ data: { dealId: id, kind: op.kind ?? "full", amountInr: amount, status: "invoiced", invoiceNo: no, invoicedOn: dayDate(on), dueOn: dayDate(op.dueOn) } });
          await event(id, "payment", `Invoice #${no} sent for ${formatInr(amount)}`);
        } else {
          const amount = op.amountInr ?? pick?.amountInr ?? d.feeInr;
          if (amount == null) { warnings.push(`${d.brand}: no amount is known for that payment.`); continue; }
          if (pick) await tx.dealPayment.update({ where: { id: pick.id }, data: { ...(op.amountInr != null && { amountInr: op.amountInr }), ...(op.dueOn && { dueOn: dayDate(op.dueOn) }) } });
          else await tx.dealPayment.create({ data: { dealId: id, kind: op.kind ?? "full", amountInr: amount, status: "expected", dueOn: dayDate(op.dueOn) } });
          await event(id, "payment", `${formatInr(amount)} expected${op.dueOn ? ` by ${op.dueOn}` : ""}`);
        }
        touched.add(id);
      } else if (op.t === "milestone") {
        const id = idOf(op.dealId);
        if (!id) continue;
        await remember(id);
        const list = await tx.dealMilestone.findMany({ where: { dealId: id }, orderBy: { position: "asc" } });
        const match = list.find((m) => m.title.toLowerCase().includes(op.title.toLowerCase().slice(0, 12)) || op.title.toLowerCase().includes(m.title.toLowerCase().slice(0, 12)));
        if (op.action === "add" && !match) await tx.dealMilestone.create({ data: { dealId: id, title: op.title, dueOn: dayDate(op.dueOn), position: list.length } });
        else if (match) await tx.dealMilestone.update({ where: { id: match.id }, data: op.action === "done" ? { done: true, doneOn: dayDate(today()) } : op.action === "undone" ? { done: false, doneOn: null } : { ...(op.dueOn && { dueOn: dayDate(op.dueOn) }) } });
        else await tx.dealMilestone.create({ data: { dealId: id, title: op.title, dueOn: dayDate(op.dueOn), position: list.length, done: op.action === "done", doneOn: op.action === "done" ? dayDate(today()) : null } });
        await event(id, "milestone", `${op.action === "done" ? "Done" : op.action === "undone" ? "Reopened" : "Added"}: ${match?.title ?? op.title}`);
        touched.add(id);
      } else if (op.t === "contact") {
        const c = await upsertContact(op.brand, op);
        const id = op.dealId ? idOf(op.dealId) : null;
        if (id) { await remember(id); await tx.deal.update({ where: { id }, data: { contactId: c.id } }); await event(id, "contact", `Contact: ${op.name}${op.role ? ` (${op.role})` : ""}`); touched.add(id); }
      } else if (op.t === "note") {
        const id = idOf(op.dealId);
        if (!id) continue;
        await remember(id);
        const before = await tx.deal.findUniqueOrThrow({ where: { id } });
        await tx.deal.update({ where: { id }, data: { notes: before.notes ? `${before.notes}\n${op.text}` : op.text } });
        await event(id, "note", op.text.slice(0, 200));
        touched.add(id);
      } else if (op.t === "lost") {
        const id = idOf(op.dealId);
        if (!id) continue;
        await remember(id);
        await tx.deal.update({ where: { id }, data: { step: "lost", closedAt: new Date(), lostReason: op.reason } });
        await event(id, "stage", `Lost${op.reason ? `: ${op.reason}` : ""}`);
        touched.add(id);
      }
    }
    await tx.dealProposal.update({ where: { id: proposalId }, data: { status: "applied", appliedAt: new Date(), snapshot: json(snapshot) } });
    return { dealIds: [...touched], warnings };
  }, { timeout: 30_000, maxWait: 15_000 });

  const refs: DealRef[] = refsOf(await db.deal.findMany({ where: { userId }, select: { id: true, brand: true, title: true, step: true, feeInr: true } }) as never);
  return { ok: true, lines: describeOps(ops, refs), ...result };
}

/** Puts everything a proposal changed back as it was, together. */
export async function undoProposal(userId: string, proposalId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const proposal = await db.dealProposal.findFirst({ where: { id: proposalId, userId } });
  if (!proposal || proposal.status !== "applied" || proposal.undoneAt) return { ok: false, error: "There's nothing to undo." };
  const snap = (proposal.snapshot ?? { updated: [], created: [], contacts: [] }) as Snapshot;
  const date = (v: unknown) => (typeof v === "string" ? new Date(v) : null);

  await db.$transaction(async (tx) => {
    await tx.deal.deleteMany({ where: { id: { in: snap.created }, userId } });
    for (const s of snap.updated) {
      const d = s.deal as Record<string, unknown>;
      if (!(await tx.deal.findFirst({ where: { id: s.id, userId } }))) continue;
      await tx.deal.update({
        where: { id: s.id },
        data: {
          brand: d.brand as string, brandKey: d.brandKey as string, title: d.title as string, step: d.step as Step, feeInr: d.feeInr as number | null, feeMaxInr: d.feeMaxInr as number | null, scope: d.scope as string,
          source: d.source as string, warmth: d.warmth as string, contactId: d.contactId as string | null, usageRights: d.usageRights as string, exclusivity: d.exclusivity as string, paymentTerms: d.paymentTerms as string,
          nextAction: d.nextAction as string, nextActionOn: date(d.nextActionOn), notes: d.notes as string, ideaId: d.ideaId as string | null, confirmedAt: date(d.confirmedAt), closedAt: date(d.closedAt), lostReason: d.lostReason as string,
        },
      });
      await tx.dealMilestone.deleteMany({ where: { dealId: s.id } });
      await tx.dealPayment.deleteMany({ where: { dealId: s.id } });
      await tx.dealMilestone.createMany({ data: s.milestones.map((m) => ({ id: m.id as string, dealId: s.id, title: m.title as string, dueOn: date(m.dueOn), done: m.done as boolean, doneOn: date(m.doneOn), position: m.position as number })) });
      await tx.dealPayment.createMany({ data: s.payments.map((p) => ({ id: p.id as string, dealId: s.id, kind: p.kind as string, amountInr: p.amountInr as number, status: p.status as string, invoiceNo: p.invoiceNo as string | null, invoicedOn: date(p.invoicedOn), dueOn: date(p.dueOn), receivedOn: date(p.receivedOn) })) });
    }
    await tx.dealEvent.deleteMany({ where: { batchId: proposalId, userId } });
    // A contact made by this change goes too, unless a deal still uses it.
    for (const id of snap.contacts) if ((await tx.deal.count({ where: { contactId: id } })) === 0) await tx.dealContact.deleteMany({ where: { id, userId } });
    await tx.dealProposal.update({ where: { id: proposalId }, data: { undoneAt: new Date() } });
  }, { timeout: 30_000, maxWait: 15_000 });
  return { ok: true };
}
