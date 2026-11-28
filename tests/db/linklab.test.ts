import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { providerForSource } from "@/server/instagram";
import { sampleExampleLinks } from "@/server/instagram/sample-data";
import { syncAccount } from "@/server/instagram/sync";
import { parseInstagramLink } from "@/lib/linklab/url";
import { STAGES } from "@/lib/linklab/types";
import { runStage } from "@/server/linklab/pipeline";
import { numbersAreGrounded, factLines } from "@/lib/linklab/summary";

/**
 * The whole report pipeline on bundled sample reels: no HikerAPI, so it costs
 * no credits. Gemini (if a key is set) labels comments and words the answer.
 */
let userId: string;
const sample = providerForSource("sample")!;

beforeAll(async () => {
  const user = await db.user.create({ data: { name: "Link Lab Test", email: `linklab-test.${Date.now()}@example.com` } });
  userId = user.id;
  const own = await syncAccount(db, sample, await sample.getProfile("kabir.onthego"));
  await db.creatorProfile.create({ data: { userId, ownAccountId: own.id } });
});
afterAll(async () => {
  await db.user.delete({ where: { id: userId } }); // cascades reports
  await db.$disconnect();
});

async function runAll(kind: "reel" | "profile", url: string, points: string[]) {
  const link = parseInstagramLink(url);
  if (!link.ok) throw new Error(link.error);
  const row = await db.linkReport.create({
    data: { userId, url: link.canonical, kind, shortcode: link.kind === "post" ? link.shortcode : null, username: link.kind === "profile" ? link.username : null, source: "sample", points, questions: kind === "reel" ? ["Kya ye reel ka hook price se shuru hota hai?"] : [] },
  });
  let report = null;
  for (const stage of STAGES) report = await runStage(userId, row.id, stage);
  return report!;
}

describe("a reel report, end to end on sample data", () => {
  it("reads the reel, its creator, comments, video and comparison, then answers", async () => {
    const link = sampleExampleLinks()[0];
    const r = await runAll("reel", link.url, ["hook_timing", "comment_mood", "compare_mine", "views_vs_usual"]);
    expect(r.status).toBe("ready");
    expect(r.media!.views).toBeGreaterThan(0);
    expect(r.owner!.username).toBe(link.owner);
    expect(r.usual!.reelsRead).toBeGreaterThan(5);
    expect(r.comments!.read).toBe(30);
    expect(Object.values(r.comments!.mood).reduce((a, b) => a + b, 0)).toBe(30);
    expect(r.comments!.themes.length).toBeGreaterThan(0);
    expect(r.video!.by).toBe("sample");
    expect(r.video!.hookAtS).toBeGreaterThan(0);
    expect(r.compare!.basis.reels).toBeGreaterThan(0);
    expect(Object.values(r.stages).every((s) => s?.state === "done" || s?.state === "skipped")).toBe(true);
    expect(r.summary!.text.length).toBeGreaterThan(20);
    // Every number in the short answer is one we computed.
    expect(numbersAreGrounded(r.summary!.text, factLines({ ...r, points: r.points } as never).map((l) => l.text).join(" "))).toBe(true);
    expect(r.summary!.answers).toHaveLength(1);
  }, 120_000);

  it("running a stage twice changes nothing and costs nothing", async () => {
    const link = sampleExampleLinks()[1];
    const first = await runAll("reel", link.url, ["comment_mood"]);
    const again = await runStage(userId, first.id, "comments");
    expect(again!.comments).toEqual(first.comments);
  }, 120_000);
});

describe("a profile report", () => {
  it("reads the creator's recent reels and skips the reel-only stages", async () => {
    const r = await runAll("profile", "https://www.instagram.com/tripwithriya/", ["views_vs_usual"]);
    expect(r.status).toBe("ready");
    expect(r.media).toBeNull();
    expect(r.owner!.username).toBe("tripwithriya");
    expect(r.usual!.median).toBeGreaterThan(0);
    expect(r.usual!.hookMix.length).toBeGreaterThan(0);
    expect(r.stages.comments?.state).toBe("skipped");
    expect(r.stages.video?.state).toBe("skipped");
    expect(r.summary!.text.length).toBeGreaterThan(20);
    expect(r.summary!.text).not.toMatch(/\b(aapka|aapke|your usual)\b/i); // it is about another creator
  }, 120_000);
});

describe("a link that isn't there", () => {
  it("fails the report with a plain reason instead of crashing", async () => {
    const row = await db.linkReport.create({ data: { userId, url: "https://www.instagram.com/reel/NoSuchCode1/", kind: "reel", shortcode: "NoSuchCode1", source: "sample", points: [] } });
    const r = await runStage(userId, row.id, "media");
    expect(r!.status).toBe("failed");
    expect(r!.error).toMatch(/couldn't find|Couldn't read/i);
  });

  it("another user can't run or read someone else's report", async () => {
    const other = await db.user.create({ data: { name: "Other", email: `linklab-other.${Date.now()}@example.com` } });
    const mine = await db.linkReport.findFirstOrThrow({ where: { userId } });
    expect(await runStage(other.id, mine.id, "media")).toBeNull();
    await db.user.delete({ where: { id: other.id } });
  });
});
