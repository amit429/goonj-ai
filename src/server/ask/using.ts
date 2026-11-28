import "server-only";
import { brainstormFacts } from "./brainstorm";
import { loadAskContext } from "./context";
import { db } from "../db";
import type { Using } from "@/components/ask/ask-view";

/** "What Goonj is using" for a brainstorm: the page's context, all from code. */
export async function usingFor(userId: string, preferredLang: string): Promise<Using | null> {
  const ctx = await loadAskContext(userId, preferredLang);
  if (!ctx) return null;
  const dumps = await db.thread.findMany({ where: { userId, kind: "dump" }, orderBy: { updatedAt: "desc" }, take: 2, select: { title: true } });
  return {
    pillars: ctx.pillars,
    niches: ctx.niches,
    facts: brainstormFacts(ctx).slice(0, 3).map((f) => ({ label: f.label, value: `${f.value} · ${f.sub}` })),
    pastDumps: dumps.map((d) => (d.title.length > 28 ? `${d.title.slice(0, 26)}…` : d.title)),
  };
}
