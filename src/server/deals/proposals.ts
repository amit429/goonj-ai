import "server-only";
import { z } from "zod";
import { answerRules, dealsDigest } from "@/lib/deals/answer";
import { describeOps } from "@/lib/deals/describe";
import { resolveOps } from "@/lib/deals/resolve";
import { aiAvailable, generateJson } from "../ai/gemini";
import { db } from "../db";
import { parseDealSpeech } from "./parse";
import { loadDeals, refsOf } from "./queries";

const answerSchema = z.object({ answer: z.string().describe("A direct answer in at most 4 short sentences") });

/** Answers a question about the deals: plain rules for the common ones, the model for the rest. */
async function answerQuestion(question: string, userId: string): Promise<string[]> {
  const deals = await loadDeals(userId);
  const rules = answerRules(question, deals);
  if (rules) return rules;
  if (!aiAvailable()) return ["I can answer about pending payments, what's due, follow-ups, and the pipeline."];
  try {
    const r = await generateJson({
      tier: "smart", schema: answerSchema, timeoutMs: 25_000,
      system: "You answer a creator's question about THEIR brand deals, using only the deals given. Never add a number, date or brand that isn't there. If the deals don't have what's needed, say exactly what is missing. Be direct, in their language and mix. No emojis.",
      prompt: `Deals:\n${dealsDigest(deals) || "none"}\n\nThey ask: "${question.replace(/"/g, "'").slice(0, 500)}"`,
    });
    return [r.answer.trim()];
  } catch {
    return ["I couldn't work that out just now. Try asking about pending payments or what's due."];
  }
}

export type ProposalResult =
  | { kind: "proposal"; id: string; lines: string[]; clarify: string | null; by: "gemini" | "rules" }
  | { kind: "answer"; lines: string[] }
  | { kind: "clarify"; text: string }
  | { kind: "none"; text: string };

/**
 * Turns what was said into a proposal the creator confirms. Nothing is written
 * to any deal until they do. Questions are answered; unclear parts are asked about.
 */
export async function createProposal(userId: string, said: string, openDealId: string | null): Promise<ProposalResult> {
  const deals = await loadDeals(userId);
  const refs = refsOf(deals);
  const open = openDealId ? refs.find((r) => r.id === openDealId) ?? null : null;

  const { ops: raw, by } = await parseDealSpeech(said, refs, open);
  const { ops, clarify, questions } = resolveOps(raw, refs, open?.id ?? null);

  if (ops.length === 0) {
    if (questions.length) return { kind: "answer", lines: (await Promise.all(questions.map((q) => answerQuestion(q, userId)))).flat() };
    if (clarify) return { kind: "clarify", text: clarify };
    return { kind: "none", text: "I couldn't find a deal update in that. Try “boAt ne 60K offer kiya, 1 reel 2 stories” or “Zostel ka payment aa gaya”." };
  }
  // Only one change waits at a time; a new one replaces an older unconfirmed one.
  await db.dealProposal.updateMany({ where: { userId, status: "pending" }, data: { status: "discarded" } });
  const lines = describeOps(ops, refs);
  const row = await db.dealProposal.create({ data: { userId, said: said.slice(0, 6000), scopeDealId: open?.id ?? null, ops: ops as never, lines: lines as never } });
  return { kind: "proposal", id: row.id, lines, clarify, by };
}
