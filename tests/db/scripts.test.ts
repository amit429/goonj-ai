import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ruleScript } from "@/lib/ideas/rule-script";
import { db } from "@/server/db";
import { applyEdit } from "@/server/ideas/script-writer";
import { getScriptView, restoreVersion, saveEdit, saveScript } from "@/server/ideas/scripts";

/** Script versions: every change is recorded, restoring never rewrites history, one script per idea. */
let userId: string;
let ideaId: string;
let other: string;

beforeAll(async () => {
  userId = (await db.user.create({ data: { name: "Script Test", email: `script-test.${Date.now()}@example.com` } })).id;
  other = (await db.user.create({ data: { name: "Other", email: `script-other.${Date.now()}@example.com` } })).id;
  ideaId = (await db.idea.create({ data: { userId, title: "Goa in ₹5K", hook: "Goa ₹5K mein?" } })).id;
});
afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: [userId, other] } } }); // cascades ideas, scripts, versions, hooks
  await db.$disconnect();
});

describe("script versions", () => {
  const body = ruleScript({ title: "Goa in ₹5K", hook: "Goa ₹5K mein?", format: "" }, 30, "hinglish");

  it("the first script is v1 and moves the idea to Scripting", async () => {
    const saved = await saveScript({ userId, ideaId, body, durationS: 30, lang: "hinglish", change: "First draft" });
    expect(saved.version).toBe(1);
    expect((await db.idea.findUniqueOrThrow({ where: { id: ideaId } })).status).toBe("scripting");
  });

  it("rewriting the same idea adds a version to the same script, never a second script", async () => {
    const again = await saveScript({ userId, ideaId, body, durationS: 45, lang: "hindi", change: "Rewritten" });
    expect(again.version).toBe(2);
    expect(await db.script.count({ where: { ideaId } })).toBe(1);
  });

  it("an edit is the next version and changes only that part", async () => {
    const view = (await getScriptView(userId, (await db.script.findUniqueOrThrow({ where: { ideaId } })).id))!;
    const edited = applyEdit(view, { field: "caption" }, "A new caption");
    const v = await saveEdit({ scriptId: view.id, body: edited, change: "Caption edited" });
    expect(v).toBe(3);
    const after = (await getScriptView(userId, view.id))!;
    expect(after.caption).toBe("A new caption");
    expect(after.hook).toBe(view.hook);
    expect(after.durationS).toBe(45);
  });

  it("restoring an old version puts it back as a new version and keeps all history", async () => {
    const script = await db.script.findUniqueOrThrow({ where: { ideaId } });
    const next = await restoreVersion(userId, script.id, 1);
    expect(next).toBe(4);
    const view = (await getScriptView(userId, script.id))!;
    expect(view.caption).toBe(body.caption);
    expect(view.durationS).toBe(30);
    expect(view.lang).toBe("hinglish");
    expect(view.versions.map((x) => x.version)).toEqual([4, 3, 2, 1]);
    expect(view.versions[0].change).toBe("Restored v1");
  });

  it("another user can't read or restore it", async () => {
    const script = await db.script.findUniqueOrThrow({ where: { ideaId } });
    expect(await getScriptView(other, script.id)).toBeNull();
    expect(await restoreVersion(other, script.id, 1)).toBeNull();
  });

  it("a hook can be saved once however many times it is saved", async () => {
    const data = { userId, text: "Goa ₹5K mein?", ideaId };
    expect((await db.savedHook.createMany({ data: [data], skipDuplicates: true })).count).toBe(1);
    expect((await db.savedHook.createMany({ data: [data], skipDuplicates: true })).count).toBe(0);
  });
});
