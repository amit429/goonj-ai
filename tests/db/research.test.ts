import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { RESEARCH_STAGES, SCAN_REQUESTS } from "@/lib/research/types";
import * as gemini from "@/server/ai/gemini";
import { db } from "@/server/db";
import { providerForSource } from "@/server/instagram";
import { SampleProvider } from "@/server/instagram/provider";
import { syncAccount } from "@/server/instagram/sync";
import { rerunResearch, runResearchStage } from "@/server/research/pipeline";
import { getBrief } from "@/server/research/store";

/**
 * Research end to end. Instagram data here is the bundled sample (no HikerAPI
 * credits). One test makes a real grounded Gemini search.
 */
let sampleUser: string;
let liveUser: string;
const sample = providerForSource("sample")!;

beforeAll(async () => {
  sampleUser = (await db.user.create({ data: { name: "Research Sample", email: `research-sample.${Date.now()}@example.com` } })).id;
  const own = await syncAccount(db, sample, await sample.getProfile("kabir.onthego"));
  await db.creatorProfile.create({ data: { userId: sampleUser, ownAccountId: own.id, niches: [{ id: "travel", role: "main" }] } });
  // A user whose own account counts as live, to see the go-ahead gate. Nothing here ever reads Instagram.
  liveUser = (await db.user.create({ data: { name: "Research Live", email: `research-live.${Date.now()}@example.com` } })).id;
  const acc = await db.instagramAccount.create({ data: { source: "hiker", username: `liveuser${Date.now()}`, igUserId: `x${Date.now()}`, followers: 50_000 } });
  await db.creatorProfile.create({ data: { userId: liveUser, ownAccountId: acc.id, niches: [{ id: "food", role: "main" }] } });
});
afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: [sampleUser, liveUser] } } });
  await db.$disconnect();
});

const create = (userId: string, question: string) => db.researchBrief.create({ data: { userId, question, title: question } });
async function runAll(userId: string, id: string) {
  let b = null;
  for (const s of RESEARCH_STAGES) b = await runResearchStage(userId, id, s);
  return b!;
}

describe("an Instagram question on sample creators", () => {
  it("plans, scans, builds the asked sections and answers, citing nothing it didn't compute", async () => {
    const row = await create(sampleUser, "Pune ke food creators, 20K se 200K wale, top 10 aur unke viral hooks dikhao");
    const b = await runAll(sampleUser, row.id);
    expect(b.status).toBe("ready");
    expect(b.plan!.niche).not.toBeNull();
    expect(b.igSource).toBe("sample");
    const kinds = b.sections!.map((s) => s.kind);
    expect(kinds).toContain("creators");
    expect(kinds).toContain("hooks");
    for (const s of b.sections!) {
      expect(s.basis.length).toBeGreaterThan(20); // always says what "top" means
      expect(s.used.reels).toBeGreaterThan(0);
    }
    expect(b.answer!.short.length).toBeGreaterThan(0);
    expect(b.answer!.short.some((x) => x.t === "ig")).toBe(true);
    expect(Object.values(b.stages).every((s) => s?.state === "done" || s?.state === "skipped")).toBe(true);
  }, 180_000);

  it("compares with your page when asked, using only numbers both sides have", async () => {
    const row = await create(sampleUser, "Top travel creators, aur meri reels se compare karo");
    const b = await runAll(sampleUser, row.id);
    const mine = b.sections!.find((s) => s.kind === "mine");
    expect(mine && mine.kind === "mine" && mine.rows.length).toBeGreaterThan(0);
    expect(b.stages.mine?.state).toBe("done");
  }, 180_000);

  it("refreshing the web part never touches Instagram", async () => {
    const row = await create(sampleUser, "Top travel creators in India right now");
    await runAll(sampleUser, row.id);
    const scan = vi.spyOn(SampleProvider.prototype, "nicheCandidates");
    const reels = vi.spyOn(SampleProvider.prototype, "listReels");
    await rerunResearch(sampleUser, row.id);
    expect(scan).not.toHaveBeenCalled();
    expect(reels).not.toHaveBeenCalled();
    scan.mockRestore();
    reels.mockRestore();
  }, 240_000);
});

describe("spending Instagram requests", () => {
  it("a plan that needs new requests waits for a go-ahead, and nothing reads Instagram until then", async () => {
    const hiker = providerForSource("hiker");
    const reads = hiker ? vi.spyOn(hiker, "nicheCandidates") : null;
    const row = await create(liveUser, "Fitness niche mein viral hooks kya hain?");
    const planned = await runResearchStage(liveUser, row.id, "plan");
    expect(planned!.status).toBe("awaiting");
    expect((await db.researchBrief.findUniqueOrThrow({ where: { id: row.id } })).work).toMatchObject({ igSource: "hiker", cost: SCAN_REQUESTS });
    // Later stages refuse to run while it waits.
    const after = await runResearchStage(liveUser, row.id, "niche");
    expect(after!.stages.niche).toBeUndefined();
    expect(after!.sections).toBeNull();
    if (reads) expect(reads).not.toHaveBeenCalled();
    reads?.mockRestore();
  }, 120_000);
});

describe("when a part fails", () => {
  it("a failing web search leaves only the web empty; the answer is still written from the rest", async () => {
    const spy = vi.spyOn(gemini, "generateGrounded").mockRejectedValue(new Error("search backend down"));
    try {
      const row = await create(sampleUser, "Top 5 creators in India right now, brands bhi batao");
      const b = await runAll(sampleUser, row.id);
      expect(b.plan!.web).not.toBeNull();
      expect(b.stages.web?.state).toBe("failed");
      expect(b.stages.web?.note).toBeTruthy();
      expect(b.web).toBeNull();
      expect(b.status).toBe("ready");
      expect(b.answer).not.toBeNull();
    } finally {
      spy.mockRestore();
    }
  }, 180_000);

  it("a stage already running is left alone; one stuck for minutes runs again", async () => {
    const row = await create(sampleUser, "Top travel creators");
    await runResearchStage(sampleUser, row.id, "plan");
    const marker = (at: number) => db.$executeRaw`UPDATE research_briefs SET stages = stages || ${JSON.stringify({ niche: { state: "running", at } })}::jsonb WHERE id = ${row.id}::uuid`;
    await marker(Date.now() - 5_000); // a reload while another request is mid-way
    const waiting = await runResearchStage(sampleUser, row.id, "niche");
    expect(waiting!.stages.niche!.state).toBe("running");
    expect(waiting!.sections).toBeNull(); // nothing was run
    await marker(Date.now() - 10 * 60_000); // the function that ran it was cut off long ago
    const rerun = await runResearchStage(sampleUser, row.id, "niche");
    expect(rerun!.stages.niche!.state).toBe("done");
    expect(rerun!.sections!.length).toBeGreaterThan(0);
  }, 120_000);

  it("a brief that finished but was never marked ready is healed, not left loading", async () => {
    const row = await create(sampleUser, "Top food creators");
    await runAll(sampleUser, row.id);
    await db.researchBrief.update({ where: { id: row.id }, data: { status: "running" } });
    expect((await getBrief(sampleUser, row.id))!.status).toBe("ready");
    expect((await db.researchBrief.findUniqueOrThrow({ where: { id: row.id } })).status).toBe("ready");
  }, 180_000);
});

describe("web research with Google Search grounding (live Gemini, no HikerAPI)", () => {
  it("returns an answer whose every key point has a numbered source, with real links", async () => {
    const row = await create(sampleUser, "ASCI rules for disclosing paid partnerships on Instagram in India");
    const b = await runAll(sampleUser, row.id);
    expect(b.status).toBe("ready");
    expect(b.web!.by).toBe("gemini");
    expect(b.web!.sources.length).toBeGreaterThanOrEqual(2);
    expect(b.web!.sources.every((s) => s.url.startsWith("http"))).toBe(true);
    // The first source is the one cited first, and numbering is dense from 1.
    expect(b.web!.sources.map((s) => s.n)).toEqual(b.web!.sources.map((_, i) => i + 1));
    expect(b.answer!.points.length).toBeGreaterThan(0);
    for (const p of b.answer!.points) expect(p.some((s) => s.t === "cite")).toBe(true);
    const cited = new Set(b.answer!.points.concat([b.answer!.short]).flatMap((p) => p.flatMap((s) => (s.t === "cite" ? s.n : []))));
    for (const n of cited) expect(b.web!.sources.some((s) => s.n === n)).toBe(true);
    const calls = await db.apiCall.findMany({ where: { reportId: row.id } });
    expect(calls.some((c) => c.provider === "gemini" && c.stage === "research/web" && c.outcome === "ok")).toBe(true);
  }, 240_000);
});
