import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { createPendingAction, decidePendingAction, type SaveItemsArgs } from "@/server/ask/store";

/**
 * Saving must be idempotent: confirming the same ideas twice, from two
 * cards, by tapping or by voice, never creates a second copy.
 */
let userId: string;
let threadId: string;

const ideas = ["Fry or Cry: Viral Recipes Tested", "Viral Travel Hacks: Smash or Pass", "Street Food Hack: Air Fryer Version"].map((title) => ({
  title, hook: "", format: "Reel", pillar: "", why: "From a brainstorm",
}));
const args = (): SaveItemsArgs => ({ origin: "brainstorm", ideas, plans: [], todos: [] });
const count = () => db.idea.count({ where: { userId } });

beforeAll(async () => {
  const user = await db.user.create({ data: { name: "DB Test", email: `db-test.${Date.now()}@example.com` } });
  userId = user.id;
  threadId = (await db.thread.create({ data: { userId, title: "test", kind: "brainstorm" } })).id;
});
afterAll(async () => {
  await db.user.delete({ where: { id: userId } }); // cascades threads, ideas, actions, trackers
  await db.$disconnect();
});

describe("saving ideas never duplicates", () => {
  it("saves each idea once", async () => {
    const a = await createPendingAction(userId, threadId, "save_items", args(), "3 ideas");
    const r = await decidePendingAction(userId, a.id, "yes", []);
    expect(r).toMatchObject({ ok: true, decision: "yes", kind: "items", created: 3 });
    expect(await count()).toBe(3);
  });

  it("confirming the same ideas again (a second card) adds nothing", async () => {
    const b = await createPendingAction(userId, threadId, "save_items", args(), "3 ideas");
    const r = await decidePendingAction(userId, b.id, "yes", []);
    expect(r).toMatchObject({ ok: true, kind: "items", created: 0 });
    expect(await count()).toBe(3);
  });

  it("deciding one action twice only writes once", async () => {
    const c = await createPendingAction(userId, threadId, "save_items", { ...args(), ideas: [{ ...ideas[0], title: "A brand new idea" }] }, "1 idea");
    expect(await decidePendingAction(userId, c.id, "yes", [])).toMatchObject({ ok: true, created: 1 });
    expect(await decidePendingAction(userId, c.id, "yes", [])).toEqual({ ok: false, reason: "already_decided" });
    expect(await count()).toBe(4);
  });

  it("a newer confirmation replaces the older open one", async () => {
    const old = await createPendingAction(userId, threadId, "save_items", args(), "3 ideas");
    const fresh = await createPendingAction(userId, threadId, "save_items", args(), "3 ideas");
    expect((await db.pendingAction.findUnique({ where: { id: old.id } }))?.decided).toBe("replaced");
    expect(await decidePendingAction(userId, old.id, "yes", [])).toEqual({ ok: false, reason: "already_decided" });
    expect(await decidePendingAction(userId, fresh.id, "no", [])).toMatchObject({ ok: true, decision: "no" });
  });

  it("tracking the same question twice keeps one tracker", async () => {
    const tracker = { title: "Reels after 8 pm vs rest", query: { account: "me", metrics: ["count"] } };
    for (let i = 0; i < 2; i++) {
      const t = await createPendingAction(userId, threadId, "create_tracker", tracker, tracker.title);
      expect(await decidePendingAction(userId, t.id, "yes", [])).toMatchObject({ ok: true, kind: "tracker" });
    }
    expect(await db.tracker.count({ where: { userId } })).toBe(1);
  });
});
