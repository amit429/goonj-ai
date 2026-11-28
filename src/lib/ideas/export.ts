import type { ScriptView } from "./view";

/** The whole script as plain text, for "Copy all" (paste into notes or send to an editor). */
export function scriptToText(s: Pick<ScriptView, "ideaTitle" | "hook" | "beats" | "shotList" | "caption" | "keywords" | "hashtags" | "durationS">): string {
  const beats = s.beats.map((b) => `${b.from}–${b.to}s  ${b.say}${b.onScreen ? `\n        On screen: ${b.onScreen}` : ""}`).join("\n");
  const shots = s.shotList.map((x, i) => `${i + 1}. ${x}`).join("\n");
  return [`${s.ideaTitle} (${s.durationS}s)`, `HOOK\n${s.hook}`, `BEATS\n${beats}`, `SHOT LIST\n${shots}`, `CAPTION\n${s.caption}`, `KEYWORDS\n${s.keywords.join(", ")}`, `HASHTAGS\n${s.hashtags.join(" ")}`].join("\n\n");
}

/** Spoken words in a beat against how many its time allows (about 2.6 a second; 3.2 is rushed). */
export function pace(say: string, seconds: number): "ok" | "fast" {
  const words = say.trim().split(/\s+/).filter(Boolean).length;
  return words > Math.max(1, seconds) * 3.2 ? "fast" : "ok";
}
