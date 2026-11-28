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
