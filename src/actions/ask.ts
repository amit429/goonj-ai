"use server";

import { z } from "zod";
import type { Block } from "@/lib/ask/blocks";
import { decisionBlocks } from "@/server/ask/answer";
import { loadAskContext } from "@/server/ask/context";
import { addAnswer, decidePendingAction } from "@/server/ask/store";
import { db } from "@/server/db";
import { getCurrentUser } from "@/server/session";

/**
 * Tapping Yes / Discard on a confirmation card. The same gate as saying
 * "haan": nothing is written until the user decides, and only once.
 */
export async function decideAction(
  actionId: string,
  decision: "yes" | "no",
): Promise<{ ok: boolean; blocks: Block[] }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, blocks: [] };
  z.string().uuid().parse(actionId);
  z.enum(["yes", "no"]).parse(decision);

  const ctx = await loadAskContext(user.id, user.preferredLang);
  const result = await decidePendingAction(user.id, actionId, decision, ctx?.posts ?? []);
  const blocks = decisionBlocks(result);

  // Record the outcome in the thread so it's there on reload.
  const action = await db.pendingAction.findFirst({ where: { id: actionId, userId: user.id }, select: { threadId: true } });
  if (action?.threadId && result.ok) await addAnswer(action.threadId, blocks, { intent: "confirm" });
  return { ok: result.ok, blocks };
}

// ─── Brain dumps and brainstorms ────────────────────────────────────────────

import type { Prisma } from "@/generated/prisma/client";
import { createPendingAction, type SaveItemsArgs } from "@/server/ask/store";

const asJson = (v: unknown) => v as Prisma.InputJsonValue;

function confirmBlock(actionId: string, title: string, summary: string): Block {
  return { type: "confirm", actionId, title, summary, status: "pending", yesLabel: "Yes, save" };
}

const countLabel = (n: number, one: string, many = `${one}s`) => (n ? `${n} ${n === 1 ? one : many}` : null);

/**
 * "Save N items" on a review sheet. Only builds a confirmation; nothing is
 * saved until the user says yes. Items come from the stored dump, by id.
 */
export async function proposeSaveItems(
  messageId: string,
  selection: { ideas: string[]; plans: string[]; todos: string[] },
): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Sign in again." };
  const sel = z.object({ ideas: z.array(z.string()), plans: z.array(z.string()), todos: z.array(z.string()) }).parse(selection);

  const message = await db.message.findFirst({ where: { id: z.string().uuid().parse(messageId), thread: { userId: user.id } } });
  const dump = (message?.blocks as Block[] | undefined)?.find((b) => b.type === "dump");
  if (!message || !dump || dump.type !== "dump") return { ok: false, error: "That brain dump isn't available." };
  // Already-saved items are never saved again, even if this page is stale.
  const done = new Set(dump.saved ? [...dump.ideas, ...dump.plans, ...dump.todos].map((i) => i.id) : (dump.savedIds ?? []));
  const fresh = (ids: string[]) => ids.filter((id) => !done.has(id));
  const pick = { ideas: fresh(sel.ideas), plans: fresh(sel.plans), todos: fresh(sel.todos) };
  if (pick.ideas.length + pick.plans.length + pick.todos.length === 0) {
    return { ok: false, error: sel.ideas.length + sel.plans.length + sel.todos.length ? "Those are already saved." : "Tick at least one item to save." };
  }

  const args: SaveItemsArgs = {
    origin: "dump",
    messageId: message.id,
    itemIds: [...pick.ideas, ...pick.plans, ...pick.todos],
    ideas: dump.ideas.filter((i) => pick.ideas.includes(i.id)).map((i) => ({ title: i.title, hook: i.hook, format: i.format, pillar: i.pillar, why: i.basis })),
    plans: dump.plans.filter((p) => pick.plans.includes(p.id)).map((p) => ({ goal: p.goal, steps: p.steps, timeframe: p.timeframe })),
    todos: dump.todos.filter((t) => pick.todos.includes(t.id)).map((t) => ({ text: t.text, due: t.due })),
  };
  const total = args.ideas.length + args.plans.length + args.todos.length;
  if (total === 0) return { ok: false, error: "Tick at least one item to save." };

  const summary = [countLabel(args.ideas.length, "idea"), countLabel(args.plans.length, "plan"), countLabel(args.todos.length, "to-do")].filter(Boolean).join(" · ");
  const action = await createPendingAction(user.id, message.threadId, "save_items", args, summary);
  await addAnswer(message.threadId, [confirmBlock(action.id, `Save ${total} item${total === 1 ? "" : "s"}?`, `${summary} → Ideas board`)], { intent: "confirm" });
  return { ok: true };
}

/** Keep or drop one angle in a brainstorm. */
export async function setAngleStatus(messageId: string, angleId: string, status: "kept" | "dropped" | "open"): Promise<{ ok: boolean }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  z.enum(["kept", "dropped", "open"]).parse(status);
  const message = await db.message.findFirst({ where: { id: z.string().uuid().parse(messageId), thread: { userId: user.id } } });
  if (!message) return { ok: false };
  // An angle that was already turned into an idea stays saved.
  const blocks = (message.blocks as Block[]).map((b) =>
    b.type === "angles" ? { ...b, items: b.items.map((a) => (a.id === angleId && a.status !== "saved" ? { ...a, status } : a)) } : b,
  );
  await db.message.update({ where: { id: message.id }, data: { blocks: asJson(blocks) } });
  return { ok: true };
}

/** "Turn into ideas": proposes saving every kept angle in the thread. */
export async function proposeSaveAngles(threadId: string): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Sign in again." };
  const thread = await db.thread.findFirst({ where: { id: z.string().uuid().parse(threadId), userId: user.id }, include: { messages: { where: { role: "goonj" } } } });
  if (!thread) return { ok: false, error: "That thread isn't available." };
  const kept = thread.messages.flatMap((m) => (m.blocks as Block[]).flatMap((b) => (b.type === "angles" ? b.items : []))).filter((a) => a.status === "kept");
  if (kept.length === 0) return { ok: false, error: "Keep at least one angle first." };

  const ctx = await loadAskContext(user.id, user.preferredLang);
  const args: SaveItemsArgs = {
    origin: "brainstorm",
    angleIds: kept.map((a) => a.id),
    ideas: kept.map((a) => ({ title: a.title, hook: "", format: a.tags.join(" · "), pillar: ctx?.pillars[0] ?? "", why: a.description })),
    plans: [],
    todos: [],
  };
  const summary = countLabel(kept.length, "idea")!;
  const action = await createPendingAction(user.id, thread.id, "save_items", args, summary);
  await addAnswer(thread.id, [confirmBlock(action.id, `Save ${summary}?`, `${kept.map((k) => `“${k.title}”`).join(", ")} → Ideas board`)], { intent: "confirm" });
  return { ok: true };
}
