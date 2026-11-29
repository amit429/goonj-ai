import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fmtDay, formatInr } from "@/lib/deals/money";
import { db } from "@/server/db";
import { loadDeal } from "@/server/deals/queries";
import { requireUser } from "@/server/session";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Invoice" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function InvoicePage({ params }: PageProps<"/deals/[dealId]/invoice">) {
  const { dealId } = await params;
  if (!UUID.test(dealId)) notFound();
  const user = await requireUser();
  const deal = await loadDeal(user.id, dealId);
  if (!deal) notFound();
  const profile = await db.creatorProfile.findUnique({ where: { userId: user.id }, include: { ownAccount: true } });
  const lines = deal.payments.filter((p) => p.status === "invoiced" || p.status === "received");
  const total = lines.reduce((s, p) => s + p.amountInr, 0);
  const no = lines.find((p) => p.invoiceNo)?.invoiceNo ?? null;
  const date = lines.find((p) => p.invoicedOn)?.invoicedOn ?? new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto max-w-3xl pb-24 print:max-w-none print:pb-0">
      <div className="mb-4 flex items-center justify-between print:hidden"><Link href={`/deals?deal=${deal.id}`} className="text-sm text-muted-foreground hover:text-ink">← Back to {deal.brand}</Link><PrintButton /></div>
      <article aria-label="Invoice" className="rounded-2xl border border-border bg-white p-8 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex items-start justify-between gap-6 border-b border-border pb-6">
          <div><h1 className="text-3xl font-bold tracking-tight text-ink">Invoice</h1><p className="mt-1 text-lg font-semibold text-ink">{no ? `#${no}` : "No invoice number yet"}</p></div>
          <div className="text-right text-sm text-muted-foreground"><p>Date</p><p className="font-semibold text-ink">{fmtDay(date)}</p></div>
        </header>
        <section className="grid gap-6 py-6 sm:grid-cols-2">
          <div><p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">From</p><p className="mt-1 font-semibold text-ink">{user.name}</p>{profile?.ownAccount && <p className="text-sm text-muted-foreground">@{profile.ownAccount.username}</p>}<p className="text-sm text-muted-foreground">{user.email}</p></div>
          <div><p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">To</p><p className="mt-1 font-semibold text-ink">{deal.brand}</p>{deal.contact && <p className="text-sm text-muted-foreground">Attn: {deal.contact.name}{deal.contact.role ? `, ${deal.contact.role}` : ""}</p>}</div>
        </section>
        <table className="w-full text-left text-sm">
          <thead className="border-y border-border text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="py-2 font-semibold">Description</th><th className="py-2 text-right font-semibold">Amount</th></tr></thead>
          <tbody>
            {lines.length === 0 ? <tr><td colSpan={2} className="py-6 text-center text-muted-foreground">No invoiced amount on this deal yet. Raise the invoice from the deal.</td></tr> : lines.map((p) => (
              <tr key={p.id} className="border-b border-border/60"><td className="py-3 text-ink">{deal.title || deal.brand}{deal.scope ? ` · ${deal.scope}` : ""} <span className="text-muted-foreground">({p.kind === "full" ? "full payment" : p.kind})</span></td><td className="py-3 text-right font-semibold tabular-nums text-ink">{formatInr(p.amountInr)}</td></tr>
            ))}
          </tbody>
          <tfoot><tr><td className="pt-4 text-right font-semibold text-ink">Total</td><td className="pt-4 text-right text-xl font-bold tabular-nums text-ink">{formatInr(total)}</td></tr></tfoot>
        </table>
        <section className="mt-8 grid gap-4 text-sm sm:grid-cols-2">
          <div><p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Payment terms</p><p className="mt-1 text-ink">{deal.paymentTerms || "As agreed"}</p>{deal.usageRights && <p className="mt-1 text-muted-foreground">Usage rights: {deal.usageRights}</p>}</div>
          <div><p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Pay to</p><p className="mt-1 text-muted-foreground">Bank / UPI details: ______________________</p><p className="text-muted-foreground">GSTIN (if registered): ______________</p></div>
        </section>
        <p className="mt-8 text-xs text-muted-foreground print:hidden">Goonj fills in what it knows. Add your bank or UPI details and GSTIN, if you have one, before you send this. It is not tax advice.</p>
      </article>
    </div>
  );
}
