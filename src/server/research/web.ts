import "server-only";
import { hostOf, insertCitations, labelFromUrl, mergeSameSources, renumber } from "@/lib/research/cite";
import { sampleWeb } from "@/lib/research/samples";
import type { Plan, WebResult, WebSource } from "@/lib/research/types";
import { generateGrounded } from "../ai/gemini";
import { capabilities } from "../capabilities";

/**
 * The web part of a brief: Gemini with Google Search grounding. Sources come
 * from the grounding metadata; a [n] marker goes after each statement that has
 * one, and statements without a source are not kept as key points later.
 */
const SYSTEM = (today: string) => `You are Goonj's research assistant for Indian Instagram creators. Search the web and answer ONLY from what the sources say.
- Today is ${today}. Assume an India context (rupees, Indian platforms and brands) unless the question says otherwise. Prefer sources from 2025 and 2026.
- Never invent a figure, a brand or a rule. If sources disagree, give the range and say they differ. If you can't find something, say so plainly.
- Put the answer first, in plain words a creator can act on. No filler, no marketing language.
- Use this format exactly, with these labels on their own lines:
SHORT ANSWER:
(2 sentences at most, with the main figure or conclusion)

KEY POINTS:
- (3 to 6 short points, one fact each)

TABLE:
(only if a comparison helps: a markdown table of 3 to 6 rows, e.g. deliverable | typical range)

ASK NEXT:
- (3 short follow-up questions a creator might ask next)`;

async function resolveSource(c: { uri: string; title: string }, n: number): Promise<WebSource> {
  let url = c.uri;
  // Google gives a redirect link; follow it once to show the real page.
  if (/vertexaisearch\.cloud\.google\.com/.test(c.uri)) {
    try {
      const res = await fetch(c.uri, { redirect: "manual", signal: AbortSignal.timeout(4000) });
      const to = res.headers.get("location");
      if (to) url = to;
    } catch {
      /* keep the redirect link: it still opens the page */
    }
  }
  const host = hostOf(url, c.title || "source");
  return { n, title: labelFromUrl(url, c.title || host), host: c.title || host, url };
}

export async function researchWeb(plan: Plan, ctx: { followers: number | null; niches: string[]; contextNote?: string }): Promise<WebResult> {
  if (capabilities.research !== "grounded") {
    const sample = sampleWeb(plan.web?.query ?? plan.title);
    if (sample) return sample;
    throw new Error(capabilities.research === "off" ? "Web research is turned off (RESEARCH_ENABLED=false)." : "Web research needs the Gemini key, and there's no bundled sample for this question.");
  }
  const today = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date());
  const about = [ctx.followers ? `The creator has about ${ctx.followers.toLocaleString("en-IN")} followers` : null, ctx.niches.length ? `and makes ${ctx.niches.join(", ")} content` : null].filter(Boolean).join(" ");
  const g = await generateGrounded({
    system: SYSTEM(today),
    prompt: `${plan.web!.query}\n${about ? `\nContext (use it only to pick relevant figures): ${about}.` : ""}${ctx.contextNote ? `\nThey asked this just before: ${ctx.contextNote}` : ""}`,
    timeoutMs: 100_000,
  });
  const raw = g.chunks.map((c, i) => ({ chunk: c, n: i + 1 }));
  const marked = insertCitations(g.text, g.supports, (i) => (g.chunks[i] ? i + 1 : null));
  const provisional: WebSource[] = raw.map(({ chunk, n }) => ({ n, title: chunk.title, host: chunk.title, url: chunk.uri }));
  const { text, sources } = renumber(marked, provisional);
  const resolved = await Promise.all(sources.map((s) => resolveSource({ uri: s.url, title: s.title }, s.n)));
  const merged = mergeSameSources(text, resolved);
  return { text: merged.text, sources: merged.sources, queries: g.queries, by: "gemini", searchedAt: new Date().toISOString() };
}
