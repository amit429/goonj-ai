/**
 * No-key transcript cleaner: used when the browser's speech recognition gave
 * the words and Gemini isn't available. A small, predictable version of the
 * Wispr-style cleanup: fillers out, "X, nahi nahi, Y" → "Y", repeats dropped.
 */

const FILLERS = [
  "umm+", "um+", "uhh+", "uh+", "hmm+", "erm", "matlab", "basically", "yaani", "you know",
  "i mean", "like,", "actually,", "toh,", "na,",
];
const FILLER_RE = new RegExp(`(^|[\\s,])(${FILLERS.join("|")})(?=[\\s,.?!]|$)`, "gi");

// "Thursday, nahi nahi, Friday" / "views mein, no no saves mein" → keep what follows.
const CORRECTION_RE = /\b([\p{L}\p{N}₹]+)(\s+mein)?[,\s]+(?:nahi nahi|nahin nahin|no no|sorry|i mean)[,\s]+/giu;

export function cleanTranscript(raw: string): { clean: string; fillersRemoved: number; corrections: number } {
  let fillersRemoved = 0;
  let corrections = 0;

  let text = raw.replace(CORRECTION_RE, () => {
    corrections++;
    return "";
  });
  text = text.replace(FILLER_RE, (_m, lead: string) => {
    fillersRemoved++;
    return lead;
  });
  // Stutters: "mere mere reels" → "mere reels".
  text = text.replace(/\b(\p{L}+)(\s+\1\b)+/giu, (_m, word: string) => {
    fillersRemoved++;
    return word;
  });

  text = text
    .replace(/\s+([,.?!])/g, "$1")
    .replace(/,{2,}/g, ",")
    .replace(/^[\s,]+|[\s,]+$/g, "")
    .replace(/\s{2,}/g, " ");
  if (text) text = text[0].toUpperCase() + text.slice(1);
  return { clean: text, fillersRemoved, corrections };
}
