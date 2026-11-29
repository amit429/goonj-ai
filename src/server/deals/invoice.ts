import "server-only";
import { formatInr } from "@/lib/deals/money";
import { db } from "../db";
import { dayDate } from "./queries";
import { nextInvoiceNo } from "./apply";

/** Raises an invoice for what hasn't been invoiced yet on a deal; returns its number. */
export async function invoiceDeal(userId: string, dealId: string): Promise<{ ok: true; invoiceNo: string; amountInr: number } | { ok: false; error: string }> {
  const deal = await db.deal.findFirst({ where: { id: dealId, userId }, include: { payments: true } });
  if (!deal) return { ok: false, error: "That deal is gone." };
  const open = deal.payments.filter((p) => p.status === "expected");
  const sent = deal.payments.find((p) => p.status === "invoiced");
  if (open.length === 0 && sent) return { ok: true, invoiceNo: sent.invoiceNo ?? "—", amountInr: sent.amountInr };
  if (open.length === 0 && deal.feeInr == null) return { ok: false, error: "Add the fee first, so there is an amount to invoice." };
  const today = new Date().toISOString().slice(0, 10);
  return db.$transaction(async (tx) => {
    const no = await nextInvoiceNo(tx, userId);
    // The next amount due: the first expected payment, else the whole fee if nothing has been set up.
    const target = open.find((p) => p.kind !== "advance") ?? open[0];
    const amount = target?.amountInr ?? deal.feeInr!;
    if (target) await tx.dealPayment.update({ where: { id: target.id }, data: { status: "invoiced", invoiceNo: no, invoicedOn: dayDate(today) } });
    else await tx.dealPayment.create({ data: { dealId, kind: "full", amountInr: amount, status: "invoiced", invoiceNo: no, invoicedOn: dayDate(today) } });
    await tx.dealEvent.create({ data: { dealId, userId, kind: "payment", text: `Invoice #${no} raised for ${formatInr(amount)}` } });
    return { ok: true as const, invoiceNo: no, amountInr: amount };
  });
}
