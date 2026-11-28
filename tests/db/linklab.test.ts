import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { providerForSource } from "@/server/instagram";
import { sampleExampleLinks } from "@/server/instagram/sample-data";
import { syncAccount } from "@/server/instagram/sync";
import { parseInstagramLink } from "@/lib/linklab/url";
import { STAGES } from "@/lib/linklab/types";
import { ProviderError } from "@/lib/instagram/types";
import { SampleProvider } from "@/server/instagram/provider";
import { recordCall, withCallContext } from "@/server/observability/calls";
import { runStage } from "@/server/linklab/pipeline";
import { getReport } from "@/server/linklab/reports";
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


describe("when a part fails", () => {
  const link = () => sampleExampleLinks()[2];
  const create = async () => {
    const parsed = parseInstagramLink(link().url);
    if (!parsed.ok || parsed.kind !== "post") throw new Error("bad link");
    return db.linkReport.create({ data: { userId, url: parsed.canonical, kind: "reel", shortcode: parsed.shortcode, source: "sample", points: ["comment_mood", "hook_timing"] } });
  };

  it("a failing comments call leaves only comments empty: everything else finishes and the report is ready", async () => {
    const spy = vi.spyOn(SampleProvider.prototype, "listComments").mockRejectedValue(new ProviderError("NOT_FOUND", "x", { status: 404, endpoint: "/v2/media/comments", detail: "Media not found" }));
    try {
      const row = await create();
      let r = null;
      for (const stage of STAGES) r = await runStage(userId, row.id, stage);
      expect(r!.stages.comments).toMatchObject({ state: "failed" });
      expect(r!.stages.comments!.note).toMatch(/comments/i);
      expect(r!.stages.comments!.note).not.toMatch(/account|handle/i);
      expect(r!.stages.comments!.detail).toContain("404");
      expect(r!.stages.comments!.detail).toContain("Media not found");
      for (const s of ["media", "owner", "video", "compare", "summary"] as const) expect(r!.stages[s]?.state, s).toBe("done");
      expect(r!.comments).toBeNull();
      expect(r!.video).not.toBeNull();
      expect(r!.summary!.text.length).toBeGreaterThan(10);
      expect(r!.status).toBe("ready");
    } finally {
      spy.mockRestore();
    }
  }, 120_000);

  it("a stage already running is left alone; one stuck for minutes is run again", async () => {
    const row = await create();
    await runStage(userId, row.id, "media");
    const marker = (at: number) => db.$executeRaw`UPDATE link_reports SET stages = stages || ${JSON.stringify({ comments: { state: "running", at } })}::jsonb WHERE id = ${row.id}::uuid`;

    await marker(Date.now() - 5_000); // a reload while another request is mid-way
    const spy = vi.spyOn(SampleProvider.prototype, "listComments");
    expect((await runStage(userId, row.id, "comments"))!.stages.comments!.state).toBe("running");
    expect(spy).not.toHaveBeenCalled();

    await marker(Date.now() - 10 * 60_000); // the function that ran it was cut off long ago
    expect((await runStage(userId, row.id, "comments"))!.stages.comments!.state).toBe("done");
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  }, 120_000);

  it("a report that finished but was never marked ready is healed, not left loading", async () => {
    const row = await create();
    for (const stage of STAGES) await runStage(userId, row.id, stage);
    await db.linkReport.update({ where: { id: row.id }, data: { status: "running" } }); // the state the creator saw
    const r = await getReport(userId, row.id);
    expect(r!.status).toBe("ready");
    expect((await db.linkReport.findUniqueOrThrow({ where: { id: row.id } })).status).toBe("ready");
  }, 120_000);
});

describe("reading more comments", () => {
  it("reads the size the creator chose, but never more than the post has", async () => {
    const parsed = parseInstagramLink(sampleExampleLinks()[0].url);
    if (!parsed.ok || parsed.kind !== "post") throw new Error("bad link");
    const row = await db.linkReport.create({ data: { userId, url: parsed.canonical, kind: "reel", shortcode: parsed.shortcode, source: "sample", points: ["comment_mood"] } });
    await runStage(userId, row.id, "media");
    const media = (await db.linkReport.findUniqueOrThrow({ where: { id: row.id } })).media as { comments: number };
    const spy = vi.spyOn(SampleProvider.prototype, "listComments");

    await runStage(userId, row.id, "comments");
    expect(spy.mock.calls[0][1]).toEqual({ limit: 30 });

    await db.linkReport.update({ where: { id: row.id }, data: { work: { commentLimit: 300 } } });
    await db.$executeRaw`UPDATE link_reports SET stages = stages || '{"comments":{"state":"pending"}}'::jsonb WHERE id = ${row.id}::uuid`;
    const r = await runStage(userId, row.id, "comments");
    expect(spy.mock.calls[1][1]).toEqual({ limit: Math.min(300, media.comments) });
    expect(r!.comments!.read).toBe(Math.min(300, media.comments));

    // A post with fewer comments than the sample asked for reads them all, not more.
    await db.linkReport.update({ where: { id: row.id }, data: { work: { commentLimit: 100 }, media: { ...(await db.linkReport.findUniqueOrThrow({ where: { id: row.id } })).media as object, comments: 12 } } });
    await db.$executeRaw`UPDATE link_reports SET stages = stages || '{"comments":{"state":"pending"}}'::jsonb WHERE id = ${row.id}::uuid`;
    await runStage(userId, row.id, "comments");
    expect(spy.mock.calls[2][1]).toEqual({ limit: 12 });
    spy.mockRestore();
  }, 120_000);
});

describe("the call log", () => {
  it("records a call with the user, report and stage it belonged to, and nothing secret", async () => {
    const row = await db.linkReport.create({ data: { userId, url: "https://www.instagram.com/reel/AAAAAAAAAAA/", kind: "reel", source: "sample", points: [] } });
    await withCallContext({ userId, reportId: row.id, stage: "comments" }, () =>
      recordCall({ provider: "hikerapi", name: "/v2/media/comments", params: { id: "3721429341889683794" }, outcome: "error", status: 404, errorCode: "NOT_FOUND", detail: "Media not found", ms: 812 }),
    );
    const saved = await db.apiCall.findFirstOrThrow({ where: { reportId: row.id } });
    expect(saved).toMatchObject({ provider: "hikerapi", name: "/v2/media/comments", outcome: "error", status: 404, userId, stage: "comments", ms: 812 });
    expect(JSON.stringify(saved)).not.toMatch(/x-access-key|api[_-]?key/i);
    await db.apiCall.deleteMany({ where: { reportId: row.id } });
  });

  it("recording never throws, even when the database refuses", async () => {
    const spy = vi.spyOn(db.apiCall, "create").mockRejectedValue(new Error("db down"));
    await expect(recordCall({ provider: "gemini", name: "m", outcome: "ok" })).resolves.toBeUndefined();
    spy.mockRestore();
  });
});
