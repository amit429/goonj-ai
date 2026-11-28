import { NextResponse } from "next/server";
import { AiUnavailableError, aiAvailable } from "@/server/ai/gemini";
import { NoSpeechError, transcribeAudio } from "@/server/ai/transcribe";
import { apiError } from "@/server/http";
import { getCurrentUser } from "@/server/session";

export const maxDuration = 60;

const MAX_BYTES = 4 * 1024 * 1024; // ~16 min of Opus at 32 kbps; under Vercel's body limit
const MAX_SECONDS = 600;
const ACCEPTED = /^audio\/(webm|ogg|mp4|mpeg|wav|x-wav|aac|m4a)/;

/**
 * Audio in, clean transcript out. The audio is only held in memory for the
 * Gemini call and is never stored (design doc § Voice data).
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Sign in to use voice.");
  if (!aiAvailable()) {
    return apiError(503, "KEY_NOT_SET", "GEMINI_API_KEY is not set.", "Use the browser's speech recognition.");
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return apiError(400, "BAD_REQUEST", "Send the audio as multipart form data.");
  }

  const audio = form.get("audio");
  if (!(audio instanceof Blob) || audio.size === 0) return apiError(400, "NO_AUDIO", "No audio received.");
  if (audio.size > MAX_BYTES) return apiError(413, "TOO_LONG", "That recording is too long.");
  const mimeType = (audio.type || "audio/webm").split(";")[0];
  if (!ACCEPTED.test(mimeType)) return apiError(415, "UNSUPPORTED_AUDIO", `Unsupported audio type ${mimeType}.`);

  const durationS = Math.min(Number(form.get("durationS")) || 0, MAX_SECONDS);
  const dictionary = String(form.get("dictionary") ?? "")
    .split(",")
    .map((w) => w.trim())
    .filter(Boolean);

  const started = Date.now();
  try {
    const transcript = await transcribeAudio(
      { base64: Buffer.from(await audio.arrayBuffer()).toString("base64"), mimeType, durationS },
      { dictionary, langHint: user.preferredLang },
    );
    return NextResponse.json({ transcript, latencyMs: Date.now() - started });
  } catch (error) {
    if (error instanceof NoSpeechError) return apiError(422, "NO_SPEECH", "Didn't catch anything. Try again, a little closer to the mic.");
    if (error instanceof AiUnavailableError) return apiError(503, "KEY_NOT_SET", error.message);
    console.error("[voice] transcription failed", error);
    return apiError(502, "TRANSCRIBE_FAILED", "Couldn't transcribe that. Try again, or type instead.");
  }
}
