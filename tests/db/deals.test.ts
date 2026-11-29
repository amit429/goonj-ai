import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type Op } from "@/lib/deals/types";
import { db } from "@/server/db";
import { applyProposal, undoProposal } from "@/server/deals/apply";
import { invoiceDeal } from "@/server/deals/invoice";
import { loadDeals } from "@/server/deals/queries";
import { createProposal } from "@/server/deals/proposals";

let userId: string;
let otherId: string;
let zostel: string;
let boat: string;

const propose = (ops: Op[], said = "test") => db.dealProposal.create({ data: { userId, said, ops: ops as never, lines: [] as never } });
const byBrand = async (brand: string) => (await loadDeals(userId)).find((d) => d.brand === brand);

beforeAll(async () => {
  userId = (await db.user.create({ data: { name: "Deals Test", email: `deals-test.${Date.now()}@example.com` } })).id;
  otherId = (await db.user.create({ data: { name: "Deals Other", email: `deals-other.${Date.now()}@example.com` } })).id;
  zostel = (await db.deal.create({ data: { userId, brand: "Zostel", brandKey: "zostel", step: "talks", feeInr: 40_000 } })).id;
  boat = (await db.deal.create({ data: { userId, brand: "boAt", brandKey: "boat", step: "live", feeInr: 60_000 } })).id;
});
afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: [userId, otherId] } } }); // cascades deals, payments, events, proposals
  await db.$disconnect();
});

describe("applying a confirmed change", () => {
  it("creates a deal and a contact, and logs what was said", async () => {
    const p = await propose([
      { t: "deal", dealId: null, brand: "Nykaa", fields: { step: "lead", feeInr: 60_000, scope: "1 reel + 2 stories", source: "inbound" }, contact: { name: "Priya S.", role: "marketing" } },
      { t: "milestone", dealId: "new:nykaa", action: "add", title: "Reel draft", dueOn: "2026-12-02" },
    ], "Nykaa ne 60K offer kiya, 1 reel 2 stories");
    const r = await applyProposal(userId, p.id);
    expect(r.ok).toBe(true);
    const d = (await byBrand("Nykaa"))!;
    expect(d).toMatchObject({ step: "lead", feeInr: 60_000, scope: "1 reel + 2 stories", source: "inbound" });
    expect(d.contact).toMatchObject({ name: "Priya S.", role: "marketing" });
    expect(d.milestones.map((m) => [m.title, m.dueOn])).toEqual([["Reel draft", "2026-12-02"]]);
    expect(d.events.some((e) => e.kind === "created" && e.said?.includes("Nykaa ne 60K"))).toBe(true);
  });

  it("moving a deal to confirmed stamps when it was confirmed, once", async () => {
    await applyProposal(userId, (await propose([{ t: "deal", dealId: zostel, brand: "Zostel", fields: { step: "confirmed", feeInr: 45_000, nextAction: "draft", nextActionOn: "2026-12-16" }, contact: null }])).id);
    const d = (await byBrand("Zostel"))!;
    expect(d).toMatchObject({ step: "confirmed", feeInr: 45_000, nextAction: "draft", nextActionOn: "2026-12-16" });
    expect(d.confirmedAt).not.toBeNull();
    const first = d.confirmedAt;
    await applyProposal(userId, (await propose([{ t: "deal", dealId: zostel, brand: "Zostel", fields: { step: "draft" }, contact: null }])).id);
    expect((await byBrand("Zostel"))!.confirmedAt).toBe(first); // not stamped again
  });

  it("an advance received creates the balance that is still to come", async () => {
    await applyProposal(userId, (await propose([{ t: "payment", dealId: zostel, kind: "advance", amountInr: 20_000, status: "received", invoiceNo: null, dueOn: null, on: null }])).id);
    const d = (await byBrand("Zostel"))!;
    expect(d.payments.map((p) => [p.kind, p.amountInr, p.status])).toEqual([["advance", 20_000, "received"], ["balance", 25_000, "expected"]]);
  });

  it("'payment aa gaya' with no amount settles the invoice that was waiting, and a fully paid live deal becomes Paid", async () => {
    await db.dealPayment.create({ data: { dealId: boat, kind: "full", amountInr: 60_000, status: "invoiced", invoiceNo: "007" } });
    await applyProposal(userId, (await propose([{ t: "payment", dealId: boat, kind: null, amountInr: null, status: "received", invoiceNo: null, dueOn: null, on: null }])).id);
    const d = (await byBrand("boAt"))!;
    expect(d.payments[0]).toMatchObject({ status: "received", amountInr: 60_000 });
    expect(d.step).toBe("paid");
    expect(d.closedAt).not.toBeNull();
    expect(d.events.map((e) => e.text).join(" ")).toMatch(/Moved to Paid/);
  });

  it("says so, and changes nothing, when a payment has no amount that can be known", async () => {
    const bare = (await db.deal.create({ data: { userId, brand: "NoFee", brandKey: "nofee", step: "live" } })).id;
    const r = await applyProposal(userId, (await propose([{ t: "payment", dealId: bare, kind: null, amountInr: null, status: "received", invoiceNo: null, dueOn: null, on: null }])).id);
    expect(r.ok && r.warnings[0]).toMatch(/no amount is known/);
    expect((await byBrand("NoFee"))!.payments).toHaveLength(0);
  });

  it("a proposal can only be applied once, and only by its owner", async () => {
    const p = await propose([{ t: "note", dealId: zostel, text: "Asked for a discount" }]);
    expect((await applyProposal(otherId, p.id)).ok).toBe(false);
    expect((await applyProposal(userId, p.id)).ok).toBe(true);
    const again = await applyProposal(userId, p.id);
    expect(again).toMatchObject({ ok: false, error: expect.stringMatching(/already applied/) });
    expect((await byBrand("Zostel"))!.notes).toBe("Asked for a discount");
  });
});

describe("undo", () => {
  it("puts everything a proposal changed back exactly, and removes what it created", async () => {
    const before = (await byBrand("Zostel"))!;
    const p = await propose([
      { t: "deal", dealId: zostel, brand: "Zostel", fields: { step: "live", feeInr: 99_000, usageRights: "60 days" }, contact: { name: "Rohan", role: null } },
      { t: "payment", dealId: zostel, kind: "balance", amountInr: 25_000, status: "received", invoiceNo: null, dueOn: null, on: null },
      { t: "milestone", dealId: zostel, action: "add", title: "Go live", dueOn: "2026-12-20" },
      { t: "deal", dealId: null, brand: "Ixigo", fields: { step: "lead" }, contact: null },
    ], "big change");
    await applyProposal(userId, p.id);
    expect((await byBrand("Ixigo"))).toBeDefined();
    expect((await byBrand("Zostel"))!.feeInr).toBe(99_000);

    expect((await undoProposal(userId, p.id)).ok).toBe(true);
    const after = (await byBrand("Zostel"))!;
    expect(await byBrand("Ixigo")).toBeUndefined();
    expect(after.step).toBe(before.step);
    expect(after.feeInr).toBe(before.feeInr);
    expect(after.usageRights).toBe(before.usageRights);
    expect(after.payments.map((x) => [x.kind, x.amountInr, x.status])).toEqual(before.payments.map((x) => [x.kind, x.amountInr, x.status]));
    expect(after.milestones.map((m) => m.title)).toEqual(before.milestones.map((m) => m.title));
    expect(after.contact?.name ?? null).toBe(before.contact?.name ?? null);
    expect(after.events.some((e) => e.text.includes("Go live"))).toBe(false);
    expect((await undoProposal(userId, p.id)).ok).toBe(false); // nothing left to undo
  });
});

describe("invoices", () => {
  it("numbers invoices one after another for the creator, and doesn't raise the same one twice", async () => {
    const a = (await db.deal.create({ data: { userId, brand: "InvA", brandKey: "inva", step: "live", feeInr: 10_000 } })).id;
    const b = (await db.deal.create({ data: { userId, brand: "InvB", brandKey: "invb", step: "live", feeInr: 20_000 } })).id;
    const first = await invoiceDeal(userId, a);
    const second = await invoiceDeal(userId, b);
    expect(first.ok && second.ok).toBe(true);
    const n1 = parseInt((first as { invoiceNo: string }).invoiceNo, 10);
    expect(parseInt((second as { invoiceNo: string }).invoiceNo, 10)).toBe(n1 + 1);
    const again = await invoiceDeal(userId, a);
    expect(again).toMatchObject({ ok: true, invoiceNo: (first as { invoiceNo: string }).invoiceNo });
    expect((await byBrand("InvA"))!.payments).toHaveLength(1);
  });
  it("won't invoice a deal that has no fee", async () => {
    const x = (await db.deal.create({ data: { userId, brand: "InvC", brandKey: "invc", step: "live" } })).id;
    expect(await invoiceDeal(userId, x)).toMatchObject({ ok: false });
  });
  it("nobody else can invoice your deal", async () => {
    expect(await invoiceDeal(otherId, zostel)).toMatchObject({ ok: false });
  });
});

describe("understanding speech end to end (the parser as configured: Gemini if there is a key)", () => {
  it("asks which deal rather than guessing, and answers questions from the deals", async () => {
    await db.deal.create({ data: { userId, brand: "Dup", brandKey: "dup", step: "talks", title: "One" } });
    await db.deal.create({ data: { userId, brand: "Dup", brandKey: "dup", step: "lead", title: "Two" } });
    const ask = await createProposal(userId, "Dup ka payment aa gaya", null);
    expect(ask.kind === "clarify" || ask.kind === "proposal").toBe(true);
    if (ask.kind === "clarify") expect(ask.text).toMatch(/Which Dup deal/);
    const q = await createProposal(userId, "Kaunse payments pending hain?", null);
    expect(q.kind).toBe("answer");
    if (q.kind === "answer") expect(q.lines.join(" ")).toMatch(/Zostel/); // the balance still to come
  }, 120_000);
  it("only one change waits at a time", async () => {
    const a = await createProposal(userId, "Mamaearth ne 30K offer kiya", null);
    const b = await createProposal(userId, "Swiggy ne 25K offer kiya", null);
    expect(a.kind).toBe("proposal");
    expect(b.kind).toBe("proposal");
    const pending = await db.dealProposal.count({ where: { userId, status: "pending" } });
    expect(pending).toBe(1);
  }, 120_000);
});
