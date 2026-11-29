/**
 * Money and dates as people say them: "60K", "₹45,000", "1.2L", "45 hazaar",
 * "40-45K", "16 Dec", "Wed", "kal". Pure; used by the no-key parser and to
 * sanity-check what the model returns.
 */

const UNIT: [RegExp, number][] = [[/^(l|lac|lacs|lakh|lakhs)$/i, 100_000], [/^(k|thousand)$/i, 1_000], [/^(hazaar|hazar|hajaar)$/i, 1_000], [/^(cr|crore|crores)$/i, 10_000_000]];
const MAX = 100_000_000; // ₹10 crore: anything more is a mistake

const toInr = (n: string, unit?: string): number | null => {
  const base = parseFloat(n.replace(/,/g, ""));
  if (!Number.isFinite(base)) return null;
  const mult = unit ? (UNIT.find(([re]) => re.test(unit))?.[1] ?? 1) : 1;
  const v = Math.round(base * mult);
  return v > 0 && v <= MAX ? v : null;
};

/** A single amount, or null. */
export function parseMoney(text: string): number | null {
  const m = text.match(/(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(lakhs?|lacs?|l|k|thousand|hazaa?r|hajaar|crores?|cr)?\b/i);
  if (!m) return null;
  const v = toInr(m[1], m[2]);
  // A bare small number (a date, a count) isn't money unless it has a rupee mark or a unit.
  if (v != null && !m[2] && !/₹|rs\.?|inr/i.test(m[0]) && v < 1000) return null;
  return v;
}

/** "40-45K", "₹40–45K", "40K se 45K": low and high, or a single amount. */
export function parseMoneyRange(text: string): { low: number; high: number | null } | null {
  const r = text.match(/(?:₹|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|l|lakh|lacs?|hazaa?r)?\s*(?:-|–|—|se|to)\s*(?:₹|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|l|lakh|lacs?|hazaa?r)\b/i);
  if (r) {
    const unit = r[4];
    const low = toInr(r[1], r[2] ?? unit);
    const high = toInr(r[3], unit);
    if (low && high && low < high) return { low, high };
  }
  const one = parseMoney(text);
  return one ? { low: one, high: null } : null;
}

export const formatInr = (n: number | null | undefined) => (n == null ? "—" : `₹${n.toLocaleString("en-IN")}`);

/** ₹3.4L, ₹85K, ₹1,200: compact for tiles and column headers. */
export function formatInrShort(n: number | null | undefined): string {
  if (n == null) return "—";
  if (n >= 100_000) {
    const lakhs = n / 100_000;
    return `₹${Number.isInteger(lakhs) ? lakhs : Math.round(lakhs * 100) / 100}L`;
  }
  if (n >= 10_000) return `₹${Math.round(n / 1000)}K`;
  return `₹${n.toLocaleString("en-IN")}`;
}

/** "₹40–45K" for a range, "₹60,000" for a single fee. */
export function formatFee(low: number | null, high: number | null): string {
  if (low == null) return "—";
  if (high == null || high <= low) return formatInr(low);
  return low >= 1000 && high >= 1000 && low % 1000 === 0 && high % 1000 === 0 ? `₹${low / 1000}–${high / 1000}K` : `${formatInr(low)}–${formatInr(high)}`;
}

// ─── Dates ──────────────────────────────────────────────────────────────────

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

const pad = (n: number) => String(n).padStart(2, "0");
/** A calendar day as YYYY-MM-DD, from its parts (no time zone involved). */
export const dayKey = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** Today's calendar day in India. */
export function istToday(now = new Date()): { y: number; m: number; d: number; weekday: number } {
  const ist = new Date(now.getTime() + 5.5 * 3600_000);
  return { y: ist.getUTCFullYear(), m: ist.getUTCMonth() + 1, d: ist.getUTCDate(), weekday: ist.getUTCDay() };
}

const addDays = (key: string, n: number) => {
  const [y, m, d] = key.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return dayKey(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
};
export const todayKey = (now = new Date()) => { const t = istToday(now); return dayKey(t.y, t.m, t.d); };
export const plusDays = addDays;

/** A day from words: "16 Dec", "Dec 16", "kal", "parso", "Wed", "next Friday", or an ISO date; null if none. */
export function parseDay(text: string, now = new Date()): string | null {
  const t = text.toLowerCase();
  const today = istToday(now);
  const base = dayKey(today.y, today.m, today.d);
  const iso = t.match(/\b(20\d\d)-(\d{2})-(\d{2})\b/);
  if (iso) return iso[0];
  const dm = t.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s*(?:of\s*)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/) ?? null;
  const md = t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s*(\d{1,2})(?:st|nd|rd|th)?\b/);
  const day = dm ? { d: Number(dm[1]), m: MONTHS.indexOf(dm[2]) + 1 } : md ? { d: Number(md[2]), m: MONTHS.indexOf(md[1]) + 1 } : null;
  if (day && day.d >= 1 && day.d <= 31) {
    // A day that has already passed this year means next year's.
    let y = today.y;
    if (day.m < today.m || (day.m === today.m && day.d < today.d - 30)) y += 1;
    return dayKey(y, day.m, day.d);
  }
  if (/\b(aaj|today)\b/.test(t)) return base;
  if (/\b(kal|tomorrow|tmrw)\b/.test(t)) return addDays(base, 1);
  if (/\b(parso|parson|day after)\b/.test(t)) return addDays(base, 2);
  const wd = DAYS.findIndex((d) => new RegExp(`\\b${d}[a-z]*\\b`).test(t) && !new RegExp(`\\b(${MONTHS.join("|")})[a-z]*\\b`).test(t.replace(new RegExp(`\\b${d}[a-z]*`), "")));
  if (wd >= 0) {
    let ahead = (wd - today.weekday + 7) % 7;
    if (ahead === 0) ahead = 7; // "Wed" said on a Wednesday means next week's
    if (/\bnext\b|agle|agla/.test(t) && ahead < 7) ahead += 7;
    return addDays(base, ahead);
  }
  return null;
}

/** "Wed 3 Dec", "28 Nov", for a stored day. */
export function fmtDay(key: string | null, opts: { weekday?: boolean } = {}): string {
  if (!key) return "";
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-IN", { ...(opts.weekday ? { weekday: "short" } : {}), day: "numeric", month: "short", timeZone: "UTC" }).format(date);
}

/** How far a day is from today: "today", "tomorrow", "in 3 days", "2 days ago". */
export function relativeDay(key: string, now = new Date()): string {
  const [y, m, d] = key.split("-").map(Number);
  const t = istToday(now);
  const diff = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(t.y, t.m - 1, t.d)) / 86_400_000);
  return diff === 0 ? "today" : diff === 1 ? "tomorrow" : diff === -1 ? "yesterday" : diff > 0 ? `in ${diff} days` : `${-diff} days ago`;
}
export const daysUntil = (key: string, now = new Date()) => {
  const [y, m, d] = key.split("-").map(Number);
  const t = istToday(now);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(t.y, t.m - 1, t.d)) / 86_400_000);
};
