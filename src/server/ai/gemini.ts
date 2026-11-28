import "server-only";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { capabilities } from "../capabilities";
import { env } from "../env";

/**
 * Gemini behind one small interface. Two tiers:
 *  - "fast"  (GEMINI_TRANSCRIBE_MODEL, flash-lite): transcription, field extraction
 *  - "smart" (GEMINI_MODEL, flash): analysis and writing
 * Output is JSON checked against a zod schema; nothing unchecked reaches the app.
 */

export class AiUnavailableError extends Error {
  constructor() {
    super("GEMINI_API_KEY is not set");
    this.name = "AiUnavailableError";
  }
}

let client: GoogleGenAI | null = null;
function gemini(): GoogleGenAI {
  if (capabilities.brain !== "gemini" || !env.GEMINI_API_KEY) throw new AiUnavailableError();
  client ??= new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  return client;
}

export function aiAvailable(): boolean {
  return capabilities.brain === "gemini";
}

type Tier = "fast" | "smart";

function modelFor(tier: Tier) {
  return tier === "fast"
    ? { model: env.GEMINI_TRANSCRIBE_MODEL, thinkingLevel: ThinkingLevel.MINIMAL }
    : { model: env.GEMINI_MODEL, thinkingLevel: ThinkingLevel.LOW };
}

/** zod → JSON Schema in the subset Gemini accepts. */
function toGeminiSchema(schema: z.ZodType): unknown {
  const json = z.toJSONSchema(schema, { target: "draft-2020-12" }) as Record<string, unknown>;
  delete json.$schema;
  return json;
}

export type JsonRequest<S extends z.ZodType> = {
  tier: Tier;
  schema: S;
  system: string;
  /** Text parts; untrusted text (captions, transcripts) should be quoted by the caller. */
  prompt: string;
  /** Optional inline media, e.g. an audio clip. */
  media?: { mimeType: string; base64: string };
  timeoutMs?: number;
};

export async function generateJson<S extends z.ZodType>(req: JsonRequest<S>): Promise<z.infer<S>> {
  const { model, thinkingLevel } = modelFor(req.tier);
  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (req.media) parts.push({ inlineData: { mimeType: req.media.mimeType, data: req.media.base64 } });
  parts.push({ text: req.prompt });

  const response = await gemini().models.generateContent({
    model,
    contents: [{ role: "user", parts }],
    config: {
      systemInstruction: req.system,
      responseMimeType: "application/json",
      responseJsonSchema: toGeminiSchema(req.schema),
      thinkingConfig: { thinkingLevel },
      temperature: 0.3,
      abortSignal: AbortSignal.timeout(req.timeoutMs ?? 30_000),
    },
  });

  const text = response.text;
  if (!text) throw new Error(`Gemini (${model}) returned no text`);
  return req.schema.parse(JSON.parse(text));
}
