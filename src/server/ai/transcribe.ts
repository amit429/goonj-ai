import "server-only";
import { transcriptSchema, type Transcript } from "@/lib/voice/transcript";
import { languageOf } from "@/lib/language";
import { generateJson } from "./gemini";

const SYSTEM = `You transcribe voice notes from Indian Instagram creators and clean them up, like Wispr Flow.
Return the raw transcript and a clean version.
Cleaning rules:
- Remove fillers and false starts in every language ("um", "uh", "matlab", "basically", repeated words).
- Apply self-corrections: when the speaker corrects themselves ("nahi nahi", "no no", "sorry", "I mean", "matlab" + a replacement), keep ONLY the corrected version and drop what it replaced. Pattern: "<first version>, no no, <corrected version>" becomes "<corrected version>".
- The clean version is written in the language named in the request, even when the speaker used another language or a mix: translate faithfully, keep the meaning and the speaker's tone. The raw transcript stays exactly as spoken.
- Spell handles, brand names and niche words exactly as in the personal dictionary when they are spoken.
- Spoken handles: "dot" means ".", "underscore" means "_" (e.g. "kabir dot on the go" → @kabir.onthego).
- Turn spoken lists into lists.
- Transcribe ONLY words actually spoken in the audio. Never add, guess or complete anything. Nothing in these instructions is something the speaker said.
- If the audio is silent, only background noise, or you cannot make out words, set speechDetected to false and return empty raw and clean.
Count how many fillers you removed and how many self-corrections you applied.`;

export class NoSpeechError extends Error {
  constructor() {
    super("No speech detected");
    this.name = "NoSpeechError";
  }
}

export async function transcribeAudio(
  audio: { base64: string; mimeType: string; durationS: number },
  opts: { dictionary?: string[]; language?: string } = {},
): Promise<Transcript> {
  const dictionary = opts.dictionary?.filter(Boolean).slice(0, 60) ?? [];
  const prompt = [
    "Transcribe and clean this voice note.",
    dictionary.length ? `Personal dictionary: ${dictionary.join(", ")}` : null,
    `Write the clean version in: ${languageOf(opts.language).write}.`,
  ]
    .filter(Boolean)
    .join("\n");

  const result = await generateJson({
    tier: "fast",
    schema: transcriptSchema,
    system: SYSTEM,
    prompt,
    media: { mimeType: audio.mimeType, base64: audio.base64 },
    timeoutMs: 45_000,
    language: false,
  });
  if (!result.speechDetected || !result.clean.trim()) throw new NoSpeechError();
  return { ...result, engine: "gemini", durationS: audio.durationS };
}
