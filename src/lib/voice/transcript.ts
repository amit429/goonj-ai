import { z } from "zod";

/** What every transcription returns, whichever engine produced it. */
export const transcriptSchema = z.object({
  speechDetected: z.boolean().describe("False when the audio is silent, only noise, or has no intelligible speech"),
  raw: z.string().describe("Every word as spoken, in the script the speaker used"),
  clean: z.string().describe("Fillers and false starts removed, self-corrections applied, lists formatted"),
  lang: z.string().describe("BCP-47 code of the main language, e.g. hi-IN, en-IN, mr-IN"),
  mixed: z.boolean().describe("True for Hinglish and other code-mixed speech"),
  fillersRemoved: z.number().int().min(0),
  corrections: z.number().int().min(0).describe("Self-corrections applied, e.g. 'Thursday, nahi, Friday'"),
});

export type Transcript = Omit<z.infer<typeof transcriptSchema>, "speechDetected"> & {
  engine: "gemini" | "browser";
  durationS: number;
};

export function languageLabel(lang: string, mixed: boolean): string {
  if (mixed) return lang.startsWith("hi") || lang.startsWith("en") ? "Hinglish" : "Mixed";
  const names: Record<string, string> = {
    hi: "Hindi", en: "English", mr: "Marathi", ta: "Tamil", te: "Telugu",
    bn: "Bengali", kn: "Kannada", gu: "Gujarati", ml: "Malayalam", pa: "Punjabi",
  };
  return names[lang.slice(0, 2)] ?? lang;
}
