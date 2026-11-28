/**
 * The no-key router: phrase tables in English, Hinglish and Hindi (both
 * scripts) mapped to an AskPlan. Predictable on purpose — it is what the
 * judges' no-key setup runs, and what Gemini falls back to.
 */
import type { PostQuery } from "@/lib/insights/query";
import type { AskPlan } from "./plan";

const MONTHS = [
  ["january", "jan", "जनवरी"], ["february", "feb", "फरवरी"], ["march", "mar", "मार्च"], ["april", "apr", "अप्रैल"],
  ["may", "मई"], ["june", "jun", "जून"], ["july", "jul", "जुलाई"], ["august", "aug", "अगस्त"],
  ["september", "sep", "sept", "सितंबर"], ["october", "oct", "अक्टूबर"], ["november", "nov", "नवंबर"], ["december", "dec", "दिसंबर"],
];

const has = (text: string, re: RegExp) => re.test(text);
const ymd = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const lastDayOf = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

const YES = /^(haan|han|haa|ha|yes|yep|yeah|ok|okay|sure|theek hai|thik hai|kar do|karo|track (it|karo)|ho jaye|bilkul|हाँ|हां)\b/;
const NO = /^(nahi|nahin|no|nope|cancel|rehne do|mat karo|chhodo|discard|नहीं)\b/;

function istToday(now: Date) {
  const ist = new Date(now.getTime() + 5.5 * 3600_000);
  return { y: ist.getUTCFullYear(), m: ist.getUTCMonth() + 1, d: ist.getUTCDate() };
}

function dateRangeFrom(text: string, now: Date): PostQuery["dateRange"] | undefined {
  const { y, m } = istToday(now);
  const days = text.match(/(?:last|pichle|pichhle|past)\s+(\d{1,3})\s*(?:days?|din)/);
  if (days) return { lastDays: Number(days[1]) };
  const months = text.match(/(?:last|pichle|pichhle|past)\s+(\d{1,2})\s*(?:months?|mahine)/);
  if (months) return { lastDays: Math.min(365, Number(months[1]) * 30) };
  if (has(text, /\b(last|pichle|pichhle|previous) (month|mahine)\b/)) {
    const pm = m === 1 ? 12 : m - 1;
    const py = m === 1 ? y - 1 : y;
    return { from: ymd(py, pm, 1), to: ymd(py, pm, lastDayOf(py, pm)) };
  }
  if (has(text, /\b(this|is) (month|mahine)\b/)) return { from: ymd(y, m, 1), to: ymd(y, m, lastDayOf(y, m)) };
  if (has(text, /\b(this|is) (week|hafte)\b|\bweek\b|hafte/)) return { lastDays: 7 };
  for (let i = 0; i < MONTHS.length; i++) {
    if (MONTHS[i].some((name) => new RegExp(`(^|[^\\p{L}])${name}([^\\p{L}]|$)`, "u").test(text))) {
      const month = i + 1;
      const year = month > m ? y - 1 : y; // "October" in January means last October
      return { from: ymd(year, month, 1), to: ymd(year, month, lastDayOf(year, month)) };
    }
  }
  return undefined;
}

function hourWindowFrom(text: string): { from: number; to: number } | undefined {
  const after = text.match(/(?:after|ke baad|baad)\s*(\d{1,2})\s*(?:pm|baje)?|(\d{1,2})\s*(?:pm|baje)\s*(?:ke)?\s*(?:baad|after)/);
  if (after) {
    let h = Number(after[1] ?? after[2]);
    // Creators mean the evening ("raat 8 baje") unless they say morning.
    if (h >= 1 && h <= 11 && !/\bam\b|subah|morning/.test(text)) h += 12;
    return { from: Math.min(h, 23), to: 24 };
  }
  const before = text.match(/(?:before|se pehle|pehle)\s*(\d{1,2})|(\d{1,2})\s*(?:pm|baje)\s*se\s*pehle/);
  if (before) {
    let h = Number(before[1] ?? before[2]);
    if (h >= 1 && h <= 11 && !/\bam\b|subah|morning/.test(text)) h += 12;
    return { from: 0, to: h };
  }
  if (has(text, /\b(morning|subah)\b/)) return { from: 6, to: 12 };
  if (has(text, /\b(afternoon|dopahar|dopehar)\b/)) return { from: 12, to: 17 };
  if (has(text, /\b(evening|shaam|sham)\b/)) return { from: 17, to: 21 };
  if (has(text, /\b(night|raat)\b/)) return { from: 20, to: 24 };
  return undefined;
}

function queryFrom(text: string, now: Date): PostQuery | null {
  const q: PostQuery = { account: "me", metrics: ["count", "medianViews"] };
  const filters: NonNullable<PostQuery["filters"]> = {};

  const dateRange = dateRangeFrom(text, now);
  if (dateRange) q.dateRange = dateRange;

  const types: ("reel" | "carousel" | "photo")[] = [];
  if (has(text, /\breels?\b|रील/)) types.push("reel");
  if (has(text, /\bcarousels?\b/)) types.push("carousel");
  if (has(text, /\b(photos?|pictures?|pics?)\b/)) types.push("photo");
  if (types.length === 1) filters.type = types;

  const hours = hourWindowFrom(text);
  if (hours) filters.postedHour = hours;
  if (has(text, /\bweekends?\b/)) filters.weekday = [6, 7];
  else if (has(text, /\bweekdays?\b/)) filters.weekday = [1, 2, 3, 4, 5];

  if (has(text, /trending audio|licensed|music|gaane|song/)) filters.audio = "licensed";
  else if (has(text, /original audio|apni awaaz|voiceover/)) filters.audio = "original";

  if (has(text, /\bhindi\b|हिंदी/)) filters.language = "hindi";
  else if (has(text, /\benglish\b/)) filters.language = "english";

  const over = text.match(/(?:over|above|se zyada|se jyada|more than)\s*(\d+(?:\.\d+)?)\s*k|(\d+(?:\.\d+)?)\s*k\s*(?:se zyada|se jyada|\+|plus)/);
  if (over) filters.views = { gte: Number(over[1] ?? over[2]) * 1000 };
  if (has(text, /breakout|viral|2x|2×/)) filters.ratio = { gte: 2 };
  if (has(text, /\b(60s?|60 seconds?|1 min(ute)?)\s*(se )?(lambe|longer|over|plus|\+)/)) filters.lengthBucket = ["60s+"];

  if (Object.keys(filters).length) q.filters = filters;

  // What to measure.
  if (has(text, /engagement|engage/)) q.metrics = ["count", "engagementRate", "medianViews"];
  else if (has(text, /\bsaves?\b/)) q.metrics = ["count", "saves", "medianViews"];
  else if (has(text, /comments?/)) q.metrics = ["count", "commentRate", "medianViews"];
  else if (has(text, /\b(avg|average|aust)\b/)) q.metrics = ["count", "avgViews", "medianViews"];

  // How to slice it.
  if (has(text, /hook/)) q.groupBy = "hookType";
  else if (has(text, /carousels? vs reels|reels? vs carousels?|format/)) {
    q.groupBy = "type";
    delete q.filters?.type;
  } else if (has(text, /length|lambai|kitne lambe/)) q.groupBy = "lengthBucket";
  else if (has(text, /weekend vs weekday|weekday vs weekend/)) {
    q.groupBy = "weekday";
    delete q.filters?.weekday;
  } else if (has(text, /month by month|har mahine|monthly/)) q.groupBy = "month";
  else if (has(text, /week by week|har hafte ka|weekly trend/)) q.groupBy = "week";
  else if (has(text, /\b(compare|vs|versus|baaki|baki|rest|others?|dusre)\b/) && q.filters) q.compareTo = "rest";
  else if (has(text, /previous|pichle se|last se|pehle se/)) q.compareTo = "previousPeriod";

  if (q.groupBy) q.metrics = q.metrics.includes("medianRatio") ? q.metrics : [...q.metrics.slice(0, 2), "medianRatio"];

  const top = text.match(/\btop\s*(\d{1,2})\b/);
  if (top) {
    q.limit = Number(top[1]);
    q.sort = { by: q.metrics.includes("saves") ? "saves" : "views", dir: "desc" };
  }

  // Needs at least one thing to filter, slice or rank by.
  const meaningful = q.dateRange || q.filters || q.groupBy || q.limit || q.compareTo;
  return meaningful ? q : null;
}

/** Applies a follow-up ("aur sirf Hindi wale?") to the previous query. */
export function narrow(previous: PostQuery, text: string, now: Date): PostQuery | null {
  const extra = queryFrom(text, now);
  if (!extra) return null;
  return {
    ...previous,
    ...(extra.dateRange ? { dateRange: extra.dateRange } : {}),
    filters: { ...previous.filters, ...extra.filters },
    ...(extra.groupBy ? { groupBy: extra.groupBy, compareTo: undefined } : {}),
    ...(extra.limit ? { limit: extra.limit, sort: extra.sort } : {}),
  };
}

export function planWithRules(
  input: string,
  ctx: { previousQuery: PostQuery | null; hasPendingAction: boolean; now: Date },
): AskPlan {
  const text = input.toLowerCase().replace(/[“”"'’]/g, "").trim();

  if (ctx.hasPendingAction) {
    if (YES.test(text)) return { kind: "confirm", decision: "yes" };
    if (NO.test(text)) return { kind: "confirm", decision: "no" };
  }

  if (has(text, /\btrack\b|har hafte|every week|keep an eye|nazar rakh|monitor/)) {
    return ctx.previousQuery ? { kind: "track" } : { kind: "clarify", question: "What should I track? Ask the question once, then say “track this”." };
  }

  // Flows still being built: say so plainly instead of guessing.
  const words = text.split(/\s+/).length;
  if (words > 45 || has(text, /brain ?dump|random thoughts/)) return { kind: "dump" };
  if (has(text, /soch raha|sochna hai|soch rahi|should i (try|add|start|switch)|kya mujhe|try karun|brainstorm|thinking (of|about)|confused (hoon|hun)|idea hai/)) return { kind: "brainstorm" };
  if (has(text, /\bscript\b|caption likh|hook likh|likh ke do|rewrite|punchy/)) return { kind: "not_yet", area: "writing" };
  if (has(text, /ideas? (bana|do|chahiye|de)|ideas? for|content ideas/)) return { kind: "not_yet", area: "ideas" };
  if (has(text, /top (\d+ )?creators|niche|viral hooks|trending (formats?|reels)|kaun(se)? creators/)) return { kind: "not_yet", area: "niche" };
  if (has(text, /kitna dete|rate card|brands? pay|algorithm|market|research/)) return { kind: "not_yet", area: "web_research" };
  if (has(text, /\bdeal\b|offer kiya|invoice|payment aa/)) return { kind: "not_yet", area: "deals" };
  if (has(text, /block karo|slot|calendar|schedule/)) return { kind: "not_yet", area: "calendar" };

  // Presets.
  if (has(text, /(kyun|kyu|why|kaise).*(nahi chali|nahin chali|flop|kam (views|chali)|didn.?t work|failed)|flop/)) return { kind: "preset", preset: "explain_last" };
  if (has(text, /kab post|best time|kis time|when (should|to) (i )?post|posting time/)) return { kind: "preset", preset: "best_time" };
  if (has(text, /kaunsa format|which format|best format|kaun sa format/) && !has(text, /vs/)) return { kind: "preset", preset: "best_format" };
  if (has(text, /competitors?|kya post kar rahe|rivals?/)) return { kind: "preset", preset: "competitors" };

  // Follow-ups narrow the last question.
  const isFollowUp = ctx.previousQuery && has(text, /^(aur|and|only|sirf|just|bas|ab|now|same|what about|unme|inme)\b/);
  if (isFollowUp && ctx.previousQuery) {
    const narrowed = narrow(ctx.previousQuery, text, ctx.now);
    if (narrowed) return { kind: "query", query: narrowed, followUp: true };
  }

  const query = queryFrom(text, ctx.now);
  if (query) return { kind: "query", query, followUp: false };

  if (has(text, /^(hi|hello|hey|namaste|help|kya kar sakte)/)) return { kind: "help" };
  return { kind: "clarify", question: "I can answer questions about your posts. Try “October ke reels jo raat 8 baje ke baad post hue, baaki se compare karo”." };
}
