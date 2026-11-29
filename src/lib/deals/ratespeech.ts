/**
 * Saying a rate card out loud: "1 reel ka 40K, story 8K, usage rights 20% extra,
 * exclusivity 15 percent". Pure; fills the card's draft, which the creator then checks and saves.
 */
import { parseMoney } from "./money";
import { type RateItem } from "./types";

export type RateSpeech = { items: { label: string; feeInr: number }[]; usagePct: number | null; exclusivityPct: number | null };

const NUM: Record<string, string> = { ek: "1", one: "1", do: "2", two: "2", teen: "3", three: "3" };
const LABEL = /\b(\d+|ek|do|teen|one|two|three)?\s*(reels?|stor(?:y|ies)|carousels?|posts?|videos?|shorts?|bundle)\b/gi;

function labelOf(clause: string): string | null {
  const parts = [...clause.matchAll(LABEL)].map((m) => {
    const n = m[1] ? NUM[m[1].toLowerCase()] ?? m[1] : "1";
    const noun = m[2].toLowerCase();
    if (noun === "bundle") return null;
    const word = noun.startsWith("stor") ? (n === "1" ? "story" : "stories") : noun.replace(/s$/, "") + (n === "1" ? "" : "s");
    return `${n} ${word}`;
  }).filter(Boolean) as string[];
  return parts.length ? parts.join(" + ") : null;
}

export function parseRateSpeech(text: string): RateSpeech {
  const out: RateSpeech = { items: [], usagePct: null, exclusivityPct: null };
  for (const clause of text.split(/[,;\n]+|\s+aur\s+|\s+and\s+/i).map((c) => c.trim()).filter(Boolean)) {
    const pct = clause.match(/(\d+(?:\.\d+)?)\s*(?:%|percent|pc|prati?shat)/i);
    if (/usage/i.test(clause) && pct) { out.usagePct = Number(pct[1]); continue; }
    if (/exclusiv/i.test(clause) && pct) { out.exclusivityPct = Number(pct[1]); continue; }
    const label = labelOf(clause);
    const fee = parseMoney(clause.replace(LABEL, " "));
    if (label && fee) out.items.push({ label, feeInr: fee });
  }
  return out;
}

/** The speech applied to the card: matching rows are updated, new ones added. */
export function applyRateSpeech(items: RateItem[], s: RateSpeech): RateItem[] {
  const next = items.map((i) => ({ ...i }));
  for (const it of s.items) {
    const hit = next.find((r) => r.label.toLowerCase() === it.label.toLowerCase());
    if (hit) hit.feeInr = it.feeInr;
    else next.push({ id: `r${Date.now().toString(36)}${next.length}`, label: it.label, feeInr: it.feeInr, note: "" });
  }
  return next;
}
