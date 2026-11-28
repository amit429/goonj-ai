import "server-only";
import { z } from "zod";
import { type Facts, factLines, numbersAreGrounded, ruleSummary } from "@/lib/linklab/summary";
import { pointLabel } from "@/lib/linklab/points";
import type { SummaryRead } from "@/lib/linklab/types";
import { aiAvailable, generateJson } from "../ai/gemini";

const schema = z.object({
  text: z.string().describe("The short answer: at most 2 sentences, about 45 words, plain and direct"),
  highlight: z.string().describe("The single most important figure with its unit, copied exactly as it appears in the text"),
});

const SYSTEM = `You write the SHORT ANSWER at the top of a report about an Instagram reel or profile, for an Indian creator.
- The reel or profile belongs to ANOTHER creator, named in the facts (@handle). The person reading is a different creator. Refer to the analysed creator by @handle or 'they/their'. Use 'you/your/aapka' ONLY for facts that say "your" (the reader's own reels).
- Answer exactly the points they asked about, in the order that matters most. Two sentences at most.
- Use ONLY the numbers in the facts given, copied exactly. Never add, round, compute or estimate any other number.
- Say it the way a smart friend would: concrete, no hype, no emojis, no "this reel shows". Hinglish is fine if the creator's language is Hinglish; otherwise English.
- If a fact is missing for a point they asked about, say so in a few words instead of guessing.
- "highlight" is one figure from the text (like "0.8 seconds" or "4.1×"), exactly as written there.`;

export async function writeSummary(facts: Facts, language: string): Promise<SummaryRead> {
  const rules = ruleSummary(facts);
  if (!aiAvailable()) return rules;
  const lines = factLines(facts);
  if (lines.length === 0) return rules;
  const factText = lines.map((l) => `${l.id}: ${l.text}`).join("\n");
  try {
    const r = await generateJson({
      tier: "smart",
      schema,
      system: SYSTEM,
      prompt: `${facts.media ? "" : "This is a creator-level report: there is no single reel, so don't mention missing reel facts.\n"}They asked about: ${facts.points.map(pointLabel).join(", ") || "the basics"}.\nTheir language: ${language}.\nFacts:\n${factText}`,
      timeoutMs: 30_000,
    });
    // Anything with a figure that isn't ours goes back to the rule-built answer.
    if (!numbersAreGrounded(r.text, factText)) {
      console.warn("[linklab] summary used an ungrounded number; using rules");
      return rules;
    }
    return { text: r.text.trim(), highlight: r.text.includes(r.highlight) ? r.highlight : null, by: "gemini", points: facts.points };
  } catch (error) {
    console.warn("[linklab] summary fell back to rules:", (error as Error).message);
    return rules;
  }
}
