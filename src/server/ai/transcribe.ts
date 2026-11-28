import "server-only";
import { transcriptSchema, type Transcript } from "@/lib/voice/transcript";
import { generateJson } from "./gemini";

const SYSTEM = `You transcribe voice notes from Indian Instagram creators and clean them up, like Wispr Flow.
Return the raw transcript and a clean version.
Cleaning rules:
- Remove fillers and false starts in every language ("um", "uh", "matlab", "basically", repeated words).
- Apply self-corrections: "Thursday, nahi nahi, Friday" becomes "Friday".
- Keep the speaker's language and mix. Hinglish stays in Roman script; pure Hindi stays in Devanagari.
- Spell handles, brand names and niche words exactly as in the personal dictionary when they are spoken.
- Spoken handles: "dot" means ".", "underscore" means "_" (e.g. "kabir dot on the go" → @kabir.onthego).
- Turn spoken lists into lists.
- Never add meaning the speaker didn't say. If the audio is silent or unclear, return empty strings.
Count how many fillers you removed and how many self-corrections you applied.`;

export async function transcribeAudio(
  audio: { base64: string; mimeType: string; durationS: number },
  opts: { dictionary?: string[]; langHint?: string } = {},
): Promise<Transcript> {
  const dictionary = opts.dictionary?.filter(Boolean).slice(0, 60) ?? [];
  const prompt = [
    "Transcribe and clean this voice note.",
    dictionary.length ? `Personal dictionary: ${dictionary.join(", ")}` : null,
    opts.langHint ? `The speaker usually talks in: ${opts.langHint}` : null,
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
  });
  return { ...result, engine: "gemini", durationS: audio.durationS };
}
