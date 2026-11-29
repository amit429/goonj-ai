/**
 * Rates the creator could put on their rate card, from deals they actually
 * agreed: only deals for a single deliverable say what that one costs. Pure.
 */
import { type DealView, isWon, type RateItem } from "./types";

const SINGLE = /^\s*(1|one|ek)\s+(reel|story|stories|carousel|post|video|short)s?\s*$/i;
const LABEL: Record<string, string> = { reel: "1 reel", story: "1 story", stories: "1 story", carousel: "1 carousel", post: "1 post", video: "1 video", short: "1 short" };

export function rateSuggestions(deals: DealView[]): { label: string; feeInr: number; from: number }[] {
  const by = new Map<string, number[]>();
  for (const d of deals) {
    const m = d.scope.match(SINGLE);
    if (!m || d.feeInr == null || !isWon(d.step)) continue;
    const label = LABEL[m[2].toLowerCase()] ?? `1 ${m[2].toLowerCase()}`;
    by.set(label, [...(by.get(label) ?? []), d.feeInr]);
  }
  return [...by.entries()].map(([label, fees]) => {
    const sorted = [...fees].sort((a, b) => a - b);
    return { label, feeInr: sorted[Math.floor(sorted.length / 2)], from: fees.length };
  });
}

export const emptyRateItems = (): RateItem[] => ["1 reel", "1 story", "1 reel + 2 stories", "1 carousel"].map((label, i) => ({ id: `r${i}`, label, feeInr: null, note: "" }));

/** A fee with the add-ons applied, e.g. a reel with 30-day usage rights. */
export const withAddOn = (fee: number, pct: number | null) => (pct ? Math.round(fee * (1 + pct / 100)) : fee);
