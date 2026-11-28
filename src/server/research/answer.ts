import "server-only";
import { z } from "zod";
import { hasCitation, highlightOf, parseResearchText, segmentsOf } from "@/lib/research/cite";
import { defaultAskNext, igFacts } from "@/lib/research/facts";
import type { Answer, Plan, Section, SectionKind, Seg, WebResult } from "@/lib/research/types";
import { numbersAreGrounded } from "@/lib/linklab/summary";
import { aiAvailable, generateJson } from "../ai/gemini";

const shortSchema = z.object({ text: z.string().describe("The short answer: at most 2 sentences, about 45 words") });
const SYSTEM = `You write the SHORT ANSWER at the top of a research brief for an Indian Instagram creator, from Instagram facts that were just measured.
- Use ONLY the facts given, and ONLY the numbers in them, copied exactly. Never add, round or compute another number, and never add a claim about the wider market.
- After each claim put the id of the fact it comes from in square brackets, like [I1]. Use only ids you were given.
- Two sentences at most. Direct and concrete, in the creator's language and mix (Hinglish in Roman script if they spoke Hinglish). No emojis, no hype.
- "Top" means what the facts say it means (median views, breakout score); don't claim more.`;

const igSegs = (text: string, facts: { id: string; kind: SectionKind }[]): Seg[] => {
  const out: Seg[] = [];
  let last = 0;
  for (const m of text.matchAll(/\[(I\d+)\]/g)) {
    if (m.index! > last) out.push({ t: "text", v: text.slice(last, m.index) });
    const f = facts.find((x) => x.id === m[1]);
    if (f) out.push({ t: "ig", section: f.kind });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ t: "text", v: text.slice(last) });
  return out.filter((s) => s.t !== "text" || s.v.length > 0);
};

/** Words the Instagram facts as a short answer: the model if there is a key and it stays inside the facts, else the facts themselves. */
async function shortFromFacts(facts: ReturnType<typeof igFacts>, question: string, language: string): Promise<{ segs: Seg[]; by: "gemini" | "rules" }> {
  const ruleSegs = (): Seg[] => facts.slice(0, 2).flatMap((f): Seg[] => [{ t: "text", v: `${f.text} ` }, { t: "ig", section: f.kind }]);
  if (!aiAvailable() || facts.length === 0) return { segs: ruleSegs(), by: "rules" };
  try {
    const factText = facts.map((f) => `${f.id}: ${f.text}`).join("\n");
    const r = await generateJson({ tier: "smart", schema: shortSchema, system: SYSTEM, prompt: `Their question: "${question.replace(/"/g, "'").slice(0, 400)}"\nTheir language: ${language}.\nFacts:\n${factText}`, timeoutMs: 30_000 });
    const known = new Set(facts.map((f) => f.id));
    const used = [...r.text.matchAll(/\[(I\d+)\]/g)].map((m) => m[1]);
    // Any figure that isn't one of the facts', or an id we didn't give, sends us back to the facts themselves.
    if (!numbersAreGrounded(r.text.replace(/\[I\d+\]/g, ""), factText) || used.some((id) => !known.has(id)) || used.length === 0) return { segs: ruleSegs(), by: "rules" };
    return { segs: igSegs(r.text, facts), by: "gemini" };
  } catch (error) {
    console.warn("[research] short answer fell back to facts:", (error as Error).message);
    return { segs: ruleSegs(), by: "rules" };
  }
}

export async function buildAnswer(args: { plan: Plan; web: WebResult | null; sections: Section[]; question: string; language: string }): Promise<Answer> {
  const { plan, web, sections, question, language } = args;
  const parsed = web ? parseResearchText(web.text) : null;
  const facts = igFacts(sections);
  const show: SectionKind[] = plan.niche?.show ?? [];

  let short: Seg[] = [];
  let by: Answer["by"] = web?.by === "sample" ? "sample" : "rules";
  let highlight: string | null = null;

  if (parsed) {
    // The web's own short answer, if it is sourced; otherwise the first sourced key point.
    const text = hasCitation(parsed.short) ? parsed.short : (parsed.points[0] ?? "");
    short = text ? segmentsOf(text) : [{ t: "text", v: "No clearly sourced answer was found for this question." }];
    highlight = highlightOf(text);
    if (web?.by === "gemini") by = "gemini";
  }
  if (facts.length > 0) {
    if (parsed) {
      const first = facts[0];
      short = [...short, { t: "text", v: ` ${first.text} ` }, { t: "ig", section: first.kind }];
    } else {
      const s = await shortFromFacts(facts, question, language);
      short = s.segs;
      by = s.by;
      highlight = highlightOf(short.map((x) => (x.t === "text" ? x.v : "")).join(""));
    }
  }
  if (short.length === 0) short = [{ t: "text", v: "Nothing could be found for this yet." }];

  const points: Seg[][] = [
    ...(parsed?.points.map(segmentsOf) ?? []),
    // The facts already used in the short answer aren't repeated.
    ...facts.slice(parsed ? 1 : 2).map((f): Seg[] => [{ t: "text", v: `${f.text} ` }, { t: "ig", section: f.kind }]),
  ];
  const askNext = parsed?.askNext.length ? parsed.askNext : defaultAskNext(show, !!web, plan.compareWithMine);
  return { short, highlight, points, table: parsed?.table ?? null, askNext, by };
}
