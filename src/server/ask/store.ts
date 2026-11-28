import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Block, UserMeta } from "@/lib/ask/blocks";
import { runQuery, type PostQuery, type QueryPost } from "@/lib/insights/query";
import { formatCompact } from "@/lib/format";
import { db } from "../db";

const json = (v: unknown) => v as Prisma.InputJsonValue;
const PENDING_TTL_MS = 10 * 60_000;

// ─── Threads and messages ───────────────────────────────────────────────────

export async function ownedThread(userId: string, threadId: string) {
  return db.thread.findFirst({ where: { id: threadId, userId } });
}

export async function createThread(userId: string, firstQuestion: string) {
  const title = firstQuestion.length > 70 ? `${firstQuestion.slice(0, 67).trimEnd()}…` : firstQuestion;
  return db.thread.create({ data: { userId, title } });
}

export async function addUserMessage(threadId: string, text: string, meta: UserMeta) {
  return db.message.create({ data: { threadId, role: "user", text, meta: json(meta) } });
}

export type AnswerMeta = {
  intent: string;
  query?: PostQuery;
  headline?: string;
  by?: "gemini" | "rules";
  sources?: import("@/lib/ask/blocks").AnswerSources;
};

export async function addAnswer(threadId: string, blocks: Block[], meta: AnswerMeta, summary?: string) {
  const text = blocks.find((b) => b.type === "headline")?.text ?? blocks.find((b) => b.type === "text")?.text ?? "";
  const [message] = await db.$transaction([
    db.message.create({ data: { threadId, role: "goonj", text, blocks: json(blocks), meta: json(meta) } }),
    db.thread.update({ where: { id: threadId }, data: { ...(summary ? { summary } : {}), updatedAt: new Date() } }),
  ]);
  return message;
}

/** The query behind the latest analytics answer, for follow-ups and tracking. */
export async function lastQuery(threadId: string): Promise<{ query: PostQuery; headline?: string } | null> {
  const answers = await db.message.findMany({
    where: { threadId, role: "goonj" },
    orderBy: { createdAt: "desc" },
    take: 6,
    select: { meta: true },
  });
  for (const a of answers) {
    const meta = a.meta as AnswerMeta;
    if (meta?.query) return { query: meta.query, headline: meta.headline };
  }
  return null;
}

export async function listThreads(userId: string) {
  return db.thread.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: 50,
    select: { id: true, title: true, kind: true, summary: true, updatedAt: true },
  });
}

export async function threadWithMessages(userId: string, threadId: string) {
  return db.thread.findFirst({
    where: { id: threadId, userId },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });
}

// ─── Confirmation gate ──────────────────────────────────────────────────────

/**
 * Creates a confirmation. Any older, still-open confirmation for the same
 * kind of change in this thread is replaced by it, so there is only ever one
 * live card — you can't confirm the same ideas twice from two cards.
 */
export async function createPendingAction(userId: string, threadId: string | null, tool: string, args: unknown, summary: string) {
  if (threadId) {
    const older = await db.pendingAction.findMany({ where: { userId, threadId, tool, decided: null }, select: { id: true } });
    if (older.length) {
      await db.pendingAction.updateMany({ where: { id: { in: older.map((o) => o.id) }, decided: null }, data: { decided: "replaced", decidedAt: new Date() } });
      for (const o of older) await markConfirmBlock(threadId, o.id, "replaced");
    }
  }
  return db.pendingAction.create({
    data: { userId, threadId, tool, args: json(args), summary, expiresAt: new Date(Date.now() + PENDING_TTL_MS) },
  });
}

/** The thread's newest undecided, unexpired confirmation. */
export async function openPendingAction(userId: string, threadId: string) {
  return db.pendingAction.findFirst({
    where: { userId, threadId, decided: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
}

export type DecisionResult =
  | { ok: true; decision: "yes"; kind: "tracker"; trackerId: string; title: string }
  | { ok: true; decision: "yes"; kind: "items"; title: string; created: number }
  | { ok: true; decision: "no" }
  | { ok: false; reason: "not_found" | "expired" | "already_decided" };

/**
 * Decides a pending action. Only a "yes" performs the write, exactly once
 * (the update is conditional on it still being undecided).
 */
export async function decidePendingAction(
  userId: string,
  actionId: string,
  decision: "yes" | "no",
  posts: QueryPost[],
): Promise<DecisionResult> {
  const action = await db.pendingAction.findFirst({ where: { id: actionId, userId } });
  if (!action) return { ok: false, reason: "not_found" };
  if (action.decided) return { ok: false, reason: "already_decided" };
  if (action.expiresAt < new Date()) return { ok: false, reason: "expired" };

  const claimed = await db.pendingAction.updateMany({
    where: { id: actionId, decided: null },
    data: { decided: decision, decidedAt: new Date() },
  });
  if (claimed.count === 0) return { ok: false, reason: "already_decided" };
  await markConfirmBlock(action.threadId, actionId, decision);
  if (decision === "no") return { ok: true, decision: "no" };

  if (action.tool === "create_tracker") {
    const { title, query } = action.args as { title: string; query: PostQuery };
    const value = trackerValue(query, posts);
    // Tracking the same question twice keeps the one tracker.
    const existing = await db.tracker.findFirst({ where: { userId, title } });
    const tracker =
      existing ??
      (await db.tracker.create({ data: { userId, title, query: json(query), lastValue: json(value), prevValue: json(value) } }));
    return { ok: true, decision: "yes", kind: "tracker", trackerId: tracker.id, title };
  }
  if (action.tool === "save_items") {
    const a = action.args as SaveItemsArgs;
    // skipDuplicates + the unique indexes make saving idempotent: anything already
    // on the board from this thread is left alone, never saved a second time.
    const [ideas, plans, todos] = await db.$transaction([
      db.idea.createMany({ skipDuplicates: true, data: a.ideas.map((i) => ({ userId, threadId: action.threadId, title: i.title, hook: i.hook, format: i.format, pillar: i.pillar, why: i.why, origin: a.origin })) }),
      db.plan.createMany({ skipDuplicates: true, data: a.plans.map((p) => ({ userId, threadId: action.threadId, goal: p.goal, steps: json(p.steps), timeframe: p.timeframe })) }),
      db.todo.createMany({ skipDuplicates: true, data: a.todos.map((t) => ({ userId, threadId: action.threadId, text: t.text, due: t.due })) }),
    ]);
    if (a.messageId) await markDumpSaved(a.messageId, a.itemIds ?? []);
    if (a.angleIds?.length && action.threadId) await markAnglesSaved(action.threadId, a.angleIds);
    const created = ideas.count + plans.count + todos.count;
    const asked = a.ideas.length + a.plans.length + a.todos.length;
    const title = created === 0 ? "These were already on your Ideas board, nothing new was added." : created < asked ? `${created} new (${asked - created} already saved).` : action.summary;
    return { ok: true, decision: "yes", kind: "items", title, created };
  }
  return { ok: false, reason: "not_found" };
}

/** Keeps the stored confirm block in step with the decision, so reloads show it. */
async function markConfirmBlock(threadId: string | null, actionId: string, decision: "yes" | "no" | "replaced") {
  if (!threadId) return;
  const messages = await db.message.findMany({ where: { threadId, role: "goonj" }, orderBy: { createdAt: "desc" }, take: 30 });
  for (const m of messages) {
    const blocks = m.blocks as Block[];
    if (!blocks.some((b) => b.type === "confirm" && b.actionId === actionId)) continue;
    const next = blocks.map((b) => (b.type === "confirm" && b.actionId === actionId ? { ...b, status: decision } : b));
    await db.message.update({ where: { id: m.id }, data: { blocks: json(next) } });
    return;
  }
}

export type SaveItemsArgs = {
  origin: "dump" | "brainstorm";
  /** The dump message whose review sheet gets marked saved. */
  messageId?: string;
  /** The dump items (ideas, plans, to-dos) this save is made of. */
  itemIds?: string[];
  /** Brainstorm angles this save is made of; they become "saved" once it is confirmed. */
  angleIds?: string[];
  ideas: { title: string; hook: string; format: string; pillar: string; why: string }[];
  plans: { goal: string; steps: string[]; timeframe: string | null }[];
  todos: { text: string; due: string | null }[];
};

/** Locks the saved items on the review sheet; the sheet is "saved" once every item is. */
async function markDumpSaved(messageId: string, itemIds: string[]) {
  const m = await db.message.findUnique({ where: { id: messageId } });
  if (!m) return;
  const blocks = (m.blocks as Block[]).map((b) => {
    if (b.type !== "dump") return b;
    const all = [...b.ideas, ...b.plans, ...b.todos].map((i) => i.id);
    const savedIds = [...new Set([...(b.savedIds ?? []), ...itemIds])];
    return { ...b, savedIds, saved: all.length > 0 && all.every((id) => savedIds.includes(id)) };
  });
  await db.message.update({ where: { id: messageId }, data: { blocks: json(blocks) } });
}

/** Kept angles that were turned into ideas stop counting as "kept". */
async function markAnglesSaved(threadId: string, angleIds: string[]) {
  const messages = await db.message.findMany({ where: { threadId, role: "goonj" } });
  for (const m of messages) {
    const blocks = m.blocks as Block[];
    if (!blocks.some((b) => b.type === "angles" && b.items.some((a) => angleIds.includes(a.id)))) continue;
    const next = blocks.map((b) =>
      b.type === "angles" ? { ...b, items: b.items.map((a) => (angleIds.includes(a.id) ? { ...a, status: "saved" as const } : a)) } : b,
    );
    await db.message.update({ where: { id: m.id }, data: { blocks: json(next) } });
  }
}

export async function setThreadKind(threadId: string, kind: "ask" | "brainstorm" | "dump") {
  await db.thread.updateMany({ where: { id: threadId, kind: { not: kind } }, data: { kind } });
}

// ─── Trackers ───────────────────────────────────────────────────────────────

export type TrackerValue = { value: number | null; display: string; at: string };

/** Reruns a tracked question and reduces it to one number for the Home card. */
export function trackerValue(query: PostQuery, posts: QueryPost[], now = new Date()): TrackerValue {
  const result = runQuery(posts, query, now);
  const at = now.toISOString();
  if (result.comparison?.ratio != null) {
    return { value: result.comparison.ratio, display: `${result.comparison.ratio.toFixed(1)}×`, at };
  }
  const first = result.groups[0];
  if (!first) return { value: null, display: "—", at };
  const metric = result.primaryMetric;
  const v = metric === "count" ? first.count : (first[metric] as number | null);
  if (v == null) return { value: null, display: "—", at };
  const display =
    metric === "engagementRate" ? `${(v * 100).toFixed(1)}%` : metric === "medianRatio" ? `${v.toFixed(1)}×` : formatCompact(Math.round(v));
  return { value: v, display, at };
}

export async function listTrackers(userId: string) {
  return db.tracker.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
}
