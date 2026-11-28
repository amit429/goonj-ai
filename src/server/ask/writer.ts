import "server-only";
import { z } from "zod";
import { aiAvailable, generateJson } from "../ai/gemini";

/**
 * Words the short answer. Code has already computed every number; the model
 * only phrases them, in the language and mix the user spoke. A template
 * answer is always ready as the fallback.
 */

const headlineSchema = z.object({
  headline: z.string().describe("One or two short sentences answering the question"),
  highlight: z.string().describe("The key phrase from the headline to emphasise, copied exactly, e.g. '1.9× the views'"),
});

const SYSTEM = `You write the first line of an answer for an Instagram creator in Goonj.
Rules:
- Use ONLY the facts given. Never invent or round numbers differently; keep "×" ratios as given.
- Write in the user's language: if they wrote English, answer in English; if Hinglish, answer fully in natural Hinglish (Roman script); if Hindi in Devanagari, answer in Devanagari. Numbers and "×" stay as given.
- One or two short sentences, direct, no greetings, no emojis, no filler.
- Describe patterns, not causes: never say something "caused" a result.
- The highlight must be a short phrase copied exactly from your headline.`;

export type Headline = { text: string; highlight?: string };

export async function writeHeadline(question: string, facts: string[], fallback: Headline): Promise<Headline> {
  if (!aiAvailable()) return fallback;
  try {
    const result = await generateJson({
      tier: "fast",
      schema: headlineSchema,
      system: SYSTEM,
      prompt: `Question: "${question.replace(/"/g, "'")}"\nFacts:\n${facts.map((f) => `- ${f}`).join("\n")}\nTemplate answer (same facts, English): ${fallback.text}`,
      timeoutMs: 8_000,
    });
    const highlight = result.headline.includes(result.highlight) ? result.highlight : undefined;
    return { text: result.headline, highlight };
  } catch (error) {
    console.warn("[ask] headline writer failed, using template:", (error as Error).message);
    return fallback;
  }
}
