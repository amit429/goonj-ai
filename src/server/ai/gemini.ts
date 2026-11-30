import "server-only";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { capabilities } from "../capabilities";
import { env } from "../env";
import { languageRule } from "@/lib/language";
import { currentLanguage, recordCall } from "../observability/calls";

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

type Tier = "fast" | "smart" | "creative" | "edit";

function modelFor(tier: Tier): { model: string; thinkingLevel?: ThinkingLevel } {
  switch (tier) {
    case "fast":
      return { model: env.GEMINI_TRANSCRIBE_MODEL, thinkingLevel: ThinkingLevel.MINIMAL };
    case "smart":
      return { model: env.GEMINI_MODEL, thinkingLevel: ThinkingLevel.LOW };
    case "creative": // ideas and scripts: the strongest model, left to think as it needs
      return { model: env.GEMINI_CREATIVE_MODEL };
    case "edit": // "aur punchy": quick, targeted rewrites
      return { model: env.GEMINI_EDIT_MODEL };
  }
}

/** zod → JSON Schema in the subset Gemini accepts. */
function toGeminiSchema(schema: z.ZodType): unknown {
  const json = z.toJSONSchema(schema, { target: "draft-2020-12" }) as Record<string, unknown>;
  delete json.$schema;
  return json;
}

/** Creative work gets more variety; routing and extraction stay precise. */
function tierTemperature(tier: Tier) {
  return tier === "creative" ? 0.9 : tier === "edit" ? 0.7 : 0.3;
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
  /** Set false for calls whose output is only structure (routing, planning): no language rule is added. */
  language?: false;
};

/** The signed-in user's chosen language is added to what the model is told, so every answer comes back in it. */
const withLanguage = (system: string, off?: false) => {
  const lang = off === false ? undefined : currentLanguage();
  return lang ? `${system}\n\n${languageRule(lang)}` : system;
};

export async function generateJson<S extends z.ZodType>(req: JsonRequest<S>): Promise<z.infer<S>> {
  const { model, thinkingLevel } = modelFor(req.tier);
  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (req.media) parts.push({ inlineData: { mimeType: req.media.mimeType, data: req.media.base64 } });
  parts.push({ text: req.prompt });

  // What is recorded about the call: sizes and token counts, never the prompt or the media itself.
  const params = { tier: req.tier, promptChars: req.prompt.length + req.system.length, ...(req.media ? { mediaKB: Math.round((req.media.base64.length * 3) / 4 / 1024), mediaType: req.media.mimeType } : {}) };
  const started = Date.now();
  let response;
  try {
    response = await gemini().models.generateContent({
      model,
      contents: [{ role: "user", parts }],
      config: {
        systemInstruction: withLanguage(req.system, req.language),
        responseMimeType: "application/json",
        responseJsonSchema: toGeminiSchema(req.schema),
        ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
        temperature: tierTemperature(req.tier),
        abortSignal: AbortSignal.timeout(req.timeoutMs ?? 30_000),
      },
    });
  } catch (error) {
    const e = error as { status?: number; name?: string; message?: string };
    await recordCall({ provider: "gemini", name: model, params, outcome: "error", status: e.status ?? null, errorCode: e.name === "TimeoutError" || e.name === "AbortError" ? "TIMEOUT" : "UPSTREAM", detail: e.message, ms: Date.now() - started });
    throw error;
  }

  const text = response.text;
  const usage = response.usageMetadata;
  const tokens = usage ? { promptTokens: usage.promptTokenCount, outputTokens: usage.candidatesTokenCount, thinkingTokens: usage.thoughtsTokenCount } : {};
  if (!text) {
    await recordCall({ provider: "gemini", name: model, params: { ...params, ...tokens }, outcome: "error", errorCode: "EMPTY", detail: "The model returned no text", ms: Date.now() - started });
    throw new Error(`Gemini (${model}) returned no text`);
  }
  try {
    const parsed = req.schema.parse(JSON.parse(text));
    await recordCall({ provider: "gemini", name: model, params: { ...params, ...tokens }, outcome: "ok", ms: Date.now() - started, bytes: text.length });
    return parsed;
  } catch (error) {
    // The model answered, but not in the shape asked for.
    await recordCall({ provider: "gemini", name: model, params: { ...params, ...tokens }, outcome: "error", errorCode: "BAD_SHAPE", detail: (error as Error).message, ms: Date.now() - started, bytes: text.length });
    throw error;
  }
}

// ─── Grounded web research ──────────────────────────────────────────────────

export type Grounded = {
  text: string;
  /** Sources the model's search used, in the order Google lists them (redirect links; resolved later) */
  chunks: { uri: string; title: string }[];
  /** Which part of the text each source supports (byte offsets) */
  supports: { segment?: { endIndex?: number }; groundingChunkIndices?: number[] }[];
  queries: string[];
};

/**
 * One answer grounded in Google Search. Grounding can't be combined with a
 * structured-output schema (the citation data disappears), so this returns
 * plain text plus the grounding metadata, and the caller reads both.
 */
export async function generateGrounded(req: { system: string; prompt: string; timeoutMs?: number }): Promise<Grounded> {
  const model = env.GEMINI_RESEARCH_MODEL;
  const params = { tool: "googleSearch", promptChars: req.prompt.length + req.system.length };
  const started = Date.now();
  let response;
  try {
    response = await gemini().models.generateContent({
      model,
      contents: [{ role: "user", parts: [{ text: req.prompt }] }],
      config: { systemInstruction: withLanguage(req.system), tools: [{ googleSearch: {} }], temperature: 0.2, abortSignal: AbortSignal.timeout(req.timeoutMs ?? 90_000) },
    });
  } catch (error) {
    const e = error as { status?: number; name?: string; message?: string };
    await recordCall({ provider: "gemini", name: model, params, outcome: "error", status: e.status ?? null, errorCode: e.name === "TimeoutError" || e.name === "AbortError" ? "TIMEOUT" : "UPSTREAM", detail: e.message, ms: Date.now() - started });
    throw error;
  }
  const meta = response.candidates?.[0]?.groundingMetadata;
  const chunks = (meta?.groundingChunks ?? []).map((c) => ({ uri: c.web?.uri ?? "", title: c.web?.title ?? "" }));
  const text = response.text ?? "";
  const usage = response.usageMetadata;
  const tokens = usage ? { promptTokens: usage.promptTokenCount, outputTokens: usage.candidatesTokenCount } : {};
  if (!text) {
    await recordCall({ provider: "gemini", name: model, params: { ...params, ...tokens }, outcome: "error", errorCode: "EMPTY", detail: "The model returned no text", ms: Date.now() - started });
    throw new Error(`Gemini (${model}) returned no text`);
  }
  await recordCall({ provider: "gemini", name: model, params: { ...params, ...tokens, searches: meta?.webSearchQueries?.length ?? 0, sources: chunks.length }, outcome: "ok", ms: Date.now() - started, bytes: text.length });
  return { text, chunks, supports: (meta?.groundingSupports ?? []) as Grounded["supports"], queries: meta?.webSearchQueries ?? [] };
}
