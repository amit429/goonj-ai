import { describe, expect, it } from "vitest";
import { dealsToCsv } from "@/lib/deals/csv";
import { describeOps } from "@/lib/deals/describe";
import { daysUntil, formatFee, formatInrShort, fmtDay, parseDay, parseMoney, parseMoneyRange, plusDays, relativeDay } from "@/lib/deals/money";
import { cleanFields, matchBrand, resolveOps } from "@/lib/deals/resolve";
import { ruleOps } from "@/lib/deals/rules";
import { dealStats } from "@/lib/deals/stats";
import { COLUMNS, columnOf, type DealRef, type DealView, newRawOp, stepForColumn } from "@/lib/deals/types";

// 29 Nov 2026 is a Sunday.
const NOW = new Date("2026-11-29T10:00:00+05:30");

describe("money as people say it", () => {
  it("reads rupees, thousands, lakhs and 'hazaar'", () => {
    expect(parseMoney("60K")).toBe(60_000);
    expect(parseMoney("₹45,000 ka offer")).toBe(45_000);
    expect(parseMoney("1.2L")).toBe(120_000);
    expect(parseMoney("45 hazaar mein")).toBe(45_000);
    expect(parseMoney("2 lakh")).toBe(200_000);
  });
  it("doesn't mistake a date or a count for money", () => {
    expect(parseMoney("16 Dec")).toBeNull();
    expect(parseMoney("2 reels")).toBeNull();
    expect(parseMoney("nothing here")).toBeNull();
  });
  it("reads a range like 40–45K", () => {
    expect(parseMoneyRange("₹40-45K offer")).toEqual({ low: 40_000, high: 45_000 });
    expect(parseMoneyRange("40K se 45K")).toEqual({ low: 40_000, high: 45_000 });
    expect(parseMoneyRange("60K")).toEqual({ low: 60_000, high: null });
  });
  it("writes it back the way the design does", () => {
    expect(formatInrShort(340_000)).toBe("₹3.4L");
    expect(formatInrShort(185_000)).toBe("₹1.85L");
    expect(formatInrShort(1_000_000)).toBe("₹10L");
    expect(formatInrShort(85_000)).toBe("₹85K");
    expect(formatInrShort(5_000)).toBe("₹5,000");
    expect(formatFee(40_000, 45_000)).toBe("₹40–45K");
    expect(formatFee(60_000, null)).toBe("₹60,000");
    expect(formatFee(null, null)).toBe("—");
  });
});

describe("dates as people say them", () => {
  it("resolves days against today in India", () => {
    expect(parseDay("draft 16 Dec", NOW)).toBe("2026-12-16");
    expect(parseDay("Wed", NOW)).toBe("2026-12-02");
    expect(parseDay("kal", NOW)).toBe("2026-11-30");
    expect(parseDay("parso", NOW)).toBe("2026-12-01");
    expect(parseDay("5 Jan", NOW)).toBe("2027-01-05"); // January has passed this year
    expect(parseDay("due 2026-12-24", NOW)).toBe("2026-12-24");
    expect(parseDay("koi date nahi", NOW)).toBeNull();
  });
  it("describes how far away a day is", () => {
    expect(relativeDay("2026-11-29", NOW)).toBe("today");
    expect(relativeDay("2026-11-30", NOW)).toBe("tomorrow");
    expect(relativeDay("2026-12-02", NOW)).toBe("in 3 days");
    expect(relativeDay("2026-11-26", NOW)).toBe("3 days ago");
    expect(daysUntil("2026-12-09", NOW)).toBe(10);
    expect(plusDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(fmtDay("2026-12-02", { weekday: true })).toBe("Wed, 2 Dec");
  });
});

const ref = (n: number, brand: string, step: DealRef["step"] = "talks", extra: Partial<DealRef> = {}): DealRef => ({ id: `id${n}`, ref: `D${n}`, brand, brandKey: brand.toLowerCase().replace(/[^a-z0-9]/g, ""), title: "", step, feeInr: null, ...extra });
const deals = [ref(1, "boAt", "draft", { title: "Airdopes travel edit" }), ref(2, "Zostel", "talks"), ref(3, "Wildcraft", "lead"), ref(4, "Skybags", "paid")];

describe("matching what was said to real deals", () => {
  it("finds a brand however it was spelled", () => {
    expect(matchBrand(deals, "boat").map((d) => d.brand)).toEqual(["boAt"]);
    expect(matchBrand(deals, "ZOSTEL").map((d) => d.brand)).toEqual(["Zostel"]);
    expect(matchBrand(deals, "no such brand")).toEqual([]);
  });
  it("resolves a payment to the one open deal for that brand", () => {
    const r = resolveOps([newRawOp({ type: "payment", brand: "boat", payStatus: "received", amount: 30_000, payKind: "advance" })], deals, null);
    expect(r.clarify).toBeNull();
    expect(r.ops).toEqual([{ t: "payment", dealId: "id1", kind: "advance", amountInr: 30_000, status: "received", invoiceNo: null, dueOn: null, on: null }]);
  });
  it("asks which deal when a brand has two open ones, instead of guessing", () => {
    const two = [...deals, ref(5, "Zostel", "lead", { title: "Hostel week" })];
    const r = resolveOps([newRawOp({ type: "payment", brand: "Zostel", payStatus: "received" })], two, null);
    expect(r.ops).toEqual([]);
    expect(r.clarify).toMatch(/Which Zostel deal/);
  });
  it("asks before inventing a deal for a payment from a brand it doesn't know", () => {
    const r = resolveOps([newRawOp({ type: "payment", brand: "Nykaa", payStatus: "received" })], deals, null);
    expect(r.clarify).toMatch(/Nykaa/);
  });
  it("creates a new deal, and lets later changes in the same breath refer to it", () => {
    const r = resolveOps([
      newRawOp({ type: "deal", brand: "Nykaa", create: true, fields: { feeInr: 50_000, scope: "1 reel" } }),
      newRawOp({ type: "payment", brand: "Nykaa", payStatus: "received", amount: 10_000, payKind: "advance" }),
    ], deals, null);
    expect(r.clarify).toBeNull();
    expect(r.ops[0]).toMatchObject({ t: "deal", dealId: null, brand: "Nykaa", fields: { step: "lead", feeInr: 50_000 } });
    expect(r.ops[1]).toMatchObject({ t: "payment", dealId: "new:nykaa" });
  });
  it("saying 'create' for a brand with an open deal updates it instead of duplicating it", () => {
    const r = resolveOps([newRawOp({ type: "deal", brand: "Zostel", create: true, fields: { feeInr: 45_000 } })], deals, null);
    expect(r.ops[0]).toMatchObject({ t: "deal", dealId: "id2" });
  });
  it("with a deal open, what names no brand is about it, but a brand that is named always wins", () => {
    const r = resolveOps([
      newRawOp({ type: "payment", payStatus: "invoiced" }),
      newRawOp({ type: "milestone", milestone: "Reel draft", milestoneAction: "add", dueOn: "2026-12-02" }),
      newRawOp({ type: "deal", brand: "Zostel", fields: { step: "confirmed" } }),
    ], deals, "id1");
    expect(r.ops.map((o) => (o as { dealId: string }).dealId)).toEqual(["id1", "id1", "id2"]);
    expect(resolveOps([newRawOp({ type: "payment", payStatus: "invoiced" })], deals, null).clarify).toMatch(/Which deal/);
  });
  it("keeps questions apart from changes", () => {
    const r = resolveOps([newRawOp({ type: "question", question: "Kaunse payments pending hain?" })], deals, null);
    expect(r).toEqual({ ops: [], clarify: null, questions: ["Kaunse payments pending hain?"] });
  });
  it("throws away money, dates and steps that make no sense", () => {
    const f = cleanFields({ feeInr: -5, feeMaxInr: 10_000, nextActionOn: "next tuesday", step: "bogus" as never, source: "spam" });
    expect(f).toEqual({ feeMaxInr: 10_000 });
    expect(cleanFields({ feeInr: 50_000, feeMaxInr: 40_000 })).toEqual({ feeInr: 50_000 });
  });
});

describe("understanding everyday phrases without a model", () => {
  it("reads the design's example: Zostel said yes at 45K, draft on 16 Dec", () => {
    const ops = ruleOps("Zostel ne 45K pe haan bola, draft 16 Dec", deals, NOW);
    expect(ops).toHaveLength(1); // one change to one deal
    expect(ops[0]).toMatchObject({ type: "deal", brand: "Zostel", create: false, fields: { step: "confirmed", feeInr: 45_000, nextAction: "draft", nextActionOn: "2026-12-16" } });
  });
  it("reads a payment that arrived, and an advance with its amount", () => {
    expect(ruleOps("boAt ka payment aa gaya", deals, NOW)[0]).toMatchObject({ type: "payment", brand: "boAt", payStatus: "received", amount: null });
    expect(ruleOps("advance 30K aa gaya boAt ka", deals, NOW)[0]).toMatchObject({ type: "payment", payKind: "advance", amount: 30_000 });
  });
  it("reads a new offer with its scope, and a rejection", () => {
    const o = ruleOps("Nykaa ne 60K offer kiya, 1 reel 2 stories", deals, NOW)[0];
    expect(o).toMatchObject({ type: "deal", brand: "Nykaa", create: true, fields: { step: "lead", feeInr: 60_000, scope: "1 reel + 2 stories" } });
    expect(ruleOps("Wildcraft ne mana kar diya", deals, NOW)[0]).toMatchObject({ type: "lost", brand: "Wildcraft" });
  });
  it("treats a question as a question", () => {
    expect(ruleOps("Kaunse payments pending hain?", deals, NOW)[0]).toMatchObject({ type: "question" });
  });
  it("a clause with no brand is about the open deal", () => {
    expect(ruleOps("advance 30K aa gaya", deals, NOW, "boAt")[0]).toMatchObject({ type: "payment", brand: "boAt", amount: 30_000 });
    expect(ruleOps("advance 30K aa gaya", deals, NOW)).toEqual([]);
  });
  it("does nothing when it can't tell, rather than guessing", () => {
    expect(ruleOps("hmm kuch samajh nahi aa raha", deals, NOW)).toEqual([]);
  });
});

describe("saying what will change", () => {
  it("writes each change in plain words", () => {
    const resolved = resolveOps([
      newRawOp({ type: "deal", brand: "Zostel", fields: { step: "confirmed", feeInr: 45_000, nextAction: "draft", nextActionOn: "2026-12-16" } }),
      newRawOp({ type: "payment", brand: "boAt", payStatus: "received", amount: 30_000, payKind: "advance" }),
      newRawOp({ type: "deal", brand: "Nykaa", create: true, fields: { feeInr: 60_000, scope: "1 reel + 2 stories" } }),
    ], deals, null);
    const lines = describeOps(resolved.ops, deals);
    expect(lines[0]).toBe("Zostel: ₹45,000 · Confirmed · next: draft Wed, 16 Dec");
    expect(lines[1]).toBe("boAt: ₹30,000 advance received");
    expect(lines[2]).toBe("New deal · Nykaa — 1 reel + 2 stories · ₹60,000 · Lead");
  });
});

const view = (o: Partial<DealView> & { id: string; step: DealView["step"] }): DealView => ({ brand: "B", title: "", feeInr: null, feeMaxInr: null, scope: "", source: "", warmth: "", contact: null, usageRights: "", exclusivity: "", paymentTerms: "", nextAction: "", nextActionOn: null, notes: "", ideaId: null, confirmedAt: null, closedAt: null, lostReason: "", createdAt: NOW.toISOString(), updatedAt: NOW.toISOString(), milestones: [], payments: [], events: [], ...o });
const pay = (amountInr: number, status: "expected" | "invoiced" | "received", dueOn: string | null = null) => ({ id: `p${amountInr}`, kind: "full" as const, amountInr, status, invoiceNo: null, invoicedOn: null, dueOn, receivedOn: null });

describe("the pipeline numbers", () => {
  const list = [
    view({ id: "a", step: "lead", feeInr: 50_000 }),
    view({ id: "b", step: "talks", feeInr: 85_000 }),
    view({ id: "c", step: "draft", feeInr: 60_000, confirmedAt: "2026-11-20T00:00:00Z", payments: [pay(30_000, "received"), pay(30_000, "expected", "2026-12-19")] }),
    view({ id: "d", step: "live", feeInr: 45_000, confirmedAt: "2026-11-10T00:00:00Z", payments: [pay(45_000, "invoiced")] }),
    view({ id: "e", step: "paid", feeInr: 40_000, confirmedAt: "2026-10-01T00:00:00Z", closedAt: "2026-11-12T00:00:00Z", payments: [pay(40_000, "received")] }),
    view({ id: "f", step: "lost", feeInr: 20_000, closedAt: "2026-11-01T00:00:00Z" }),
  ];
  it("adds up what is open, confirmed this month, and awaiting payment", () => {
    const s = dealStats(list, NOW);
    expect(s.openPipeline).toEqual({ inr: 240_000, count: 4 }); // not paid, not lost
    expect(s.confirmedThisMonth).toEqual({ inr: 105_000, count: 2 }); // c and d, not e (October)
    expect(s.awaiting).toEqual({ inr: 75_000, count: 2 }); // c's balance (dated) and d's invoice
    expect(s.byColumn.production).toEqual({ count: 1, inr: 60_000 });
    expect(s.byColumn.negotiating.inr).toBe(85_000);
  });
  it("win rate is won over decided, in the last 90 days, and says nothing when nothing was decided", () => {
    expect(dealStats(list, NOW).winRate).toEqual({ pct: 75, won: 3, lost: 1 });
    expect(dealStats([view({ id: "x", step: "lead" })], NOW).winRate.pct).toBeNull();
  });
  it("maps the board's columns to steps and back", () => {
    expect(columnOf("draft")).toBe("production");
    expect(columnOf("lost")).toBeNull();
    expect(stepForColumn("production", "draft")).toBe("draft"); // already belongs there
    expect(stepForColumn("production", "talks")).toBe("confirmed");
    expect(COLUMNS.map((c) => c.id)).toEqual(["lead", "negotiating", "production", "live", "paid"]);
  });
});

describe("exporting to a spreadsheet", () => {
  it("quotes values and defuses anything a spreadsheet would run as a formula", () => {
    const csv = dealsToCsv([view({ id: "a", step: "talks", brand: '=HYPERLINK("x")', title: 'Reel, "special"', feeInr: 40_000, feeMaxInr: 45_000 })]);
    const row = csv.split("\n")[1];
    expect(row.startsWith("\"'=HYPERLINK(\"\"x\"\")\"")).toBe(true);
    expect(row).toContain('"Reel, ""special"""');
    expect(row).toContain("₹40–45K");
    expect(csv.split("\n")[0]).toContain("Brand,Deal,Stage");
  });
});

import { applyRateSpeech, parseRateSpeech } from "@/lib/deals/ratespeech";
import { rateSuggestions } from "@/lib/deals/rates";

describe("a rate card said out loud", () => {
  it("fills rows and the add-ons from one breath", () => {
    const s = parseRateSpeech("1 reel ka 40K, story 8K, 1 reel + 2 stories 50K, usage rights 20% extra, exclusivity 15 percent");
    expect(s.items).toEqual([{ label: "1 reel", feeInr: 40_000 }, { label: "1 story", feeInr: 8_000 }, { label: "1 reel + 2 stories", feeInr: 50_000 }]);
    expect(s.usagePct).toBe(20);
    expect(s.exclusivityPct).toBe(15);
  });
  it("updates a row that is already there and adds the rest, ignoring talk that isn't about rates", () => {
    const items = [{ id: "a", label: "1 reel", feeInr: null, note: "" }];
    const next = applyRateSpeech(items, parseRateSpeech("ek reel 45 hazaar, carousel 12K"));
    expect(next.map((r) => [r.label, r.feeInr])).toEqual([["1 reel", 45_000], ["1 carousel", 12_000]]);
    expect(parseRateSpeech("aaj mausam accha hai")).toEqual({ items: [], usagePct: null, exclusivityPct: null });
  });
  it("suggests a rate only from deals for a single deliverable that were agreed", () => {
    const d = (scope: string, feeInr: number, step: DealView["step"]) => ({ ...view({ id: scope + feeInr, step }), scope, feeInr });
    const s = rateSuggestions([d("1 reel", 40_000, "paid"), d("1 reel", 50_000, "live"), d("1 reel", 90_000, "lead"), d("1 reel + 2 stories", 60_000, "paid"), d("1 story", 8_000, "confirmed")]);
    expect(s).toEqual([{ label: "1 reel", feeInr: 50_000, from: 2 }, { label: "1 story", feeInr: 8_000, from: 1 }]);
  });
});

describe("the phone's deal cards", () => {
  const base = { id: "d", brand: "boAt", title: "", step: "draft", feeInr: 40_000, feeMaxInr: null, scope: "2 reels", source: "", warmth: "", contact: null, usageRights: "", exclusivity: "", paymentTerms: "", nextAction: "", nextActionOn: null, confirmedAt: null, closedAt: null, lostReason: "", createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-01T00:00:00Z", milestones: [], payments: [], events: [] } as unknown as import("@/lib/deals/types").DealView;
  const NOW = new Date("2026-12-01T10:00:00+05:30");
  it("measures progress from the stage and what is ticked off", async () => {
    const { dealProgress } = await import("@/lib/deals/display");
    expect(dealProgress({ ...base, step: "lead" })).toBeLessThan(0.1);
    expect(dealProgress({ ...base, step: "paid" })).toBe(1);
    const ms = [{ id: "1", title: "Draft 1", dueOn: "2026-12-08", done: true, doneOn: null }, { id: "2", title: "Go live", dueOn: "2026-12-18", done: false, doneOn: null }];
    const half = dealProgress({ ...base, milestones: ms });
    expect(half).toBeGreaterThan(dealProgress({ ...base, milestones: [] }));
    expect(half).toBeLessThan(1);
  });
  it("says what is next and when it is due", async () => {
    const { nextLine, dueLabel } = await import("@/lib/deals/display");
    const ms = [{ id: "1", title: "Draft 1", dueOn: "2026-12-08", done: false, doneOn: null }, { id: "2", title: "Go live", dueOn: "2026-12-18", done: false, doneOn: null }];
    expect(nextLine({ ...base, milestones: ms })).toBe("Next: draft 1 · 8 Dec");
    expect(dueLabel({ ...base, milestones: ms }, NOW)).toEqual({ text: "Due 8 Dec", tone: "muted" });
    expect(dueLabel({ ...base, milestones: [{ ...ms[0], dueOn: "2026-12-03" }] }, NOW).tone).toBe("warn");
    expect(dueLabel({ ...base, step: "paid" }).text).toBe("Paid");
    const live = { ...base, step: "live", payments: [{ id: "p", kind: "full", amountInr: 35_000, status: "invoiced", invoiceNo: "1", invoicedOn: "2026-11-24", dueOn: null, receivedOn: null }] } as unknown as import("@/lib/deals/types").DealView;
    expect(dueLabel(live, NOW)).toEqual({ text: "Unpaid", tone: "warn" });
    expect(nextLine(live)).toBe("Invoice sent 24 Nov");
    expect(nextLine({ ...base, step: "lead" })).toBe("New lead");
  });
});
