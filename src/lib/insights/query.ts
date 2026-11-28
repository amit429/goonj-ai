/**
 * Ask anything about your posts: the query engine (design doc § query engine).
 *
 * The model never computes numbers. It (or the rule router) fills a
 * PostQuery; this code runs it over stored posts and returns groups, numbers,
 * the posts behind them and honest warnings.
 */
import { z } from "zod";
import type { Post } from "@/generated/prisma/client";
import { HOOK_LABELS, median, type HookType } from "./features";

// ─── The query ──────────────────────────────────────────────────────────────

const HOOK_TYPES = Object.keys(HOOK_LABELS) as [HookType, ...HookType[]];
export const LENGTH_BUCKETS = ["<15s", "15-30s", "30-60s", "60s+"] as const;
export const METRICS = [
  "count",
  "medianViews",
  "avgViews",
  "medianRatio",
  "engagementRate",
  "commentRate",
  "likes",
  "comments",
  "saves",
] as const;
export const GROUP_BYS = ["type", "lengthBucket", "weekday", "postedHour", "hookType", "audio", "language", "week", "month"] as const;

export type Metric = (typeof METRICS)[number];
export type GroupBy = (typeof GROUP_BYS)[number];

const range = z.object({ gte: z.number().optional(), lte: z.number().optional() });

export const postQuerySchema = z.object({
  /** "me" or a tracked account's handle. */
  account: z.string().default("me"),
  dateRange: z
    .object({
      lastDays: z.number().int().positive().max(365).optional(),
      from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Inclusive, YYYY-MM-DD, IST"),
      to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Inclusive, YYYY-MM-DD, IST"),
    })
    .optional(),
  filters: z
    .object({
      type: z.array(z.enum(["reel", "carousel", "photo"])).optional(),
      views: range.optional(),
      ratio: range.optional().describe("Views vs the account's usual, e.g. gte 2 for breakouts"),
      lengthBucket: z.array(z.enum(LENGTH_BUCKETS)).optional(),
      weekday: z.array(z.number().int().min(1).max(7)).optional().describe("1 = Monday … 7 = Sunday, IST"),
      postedHour: z
        .object({ from: z.number().int().min(0).max(24), to: z.number().int().min(0).max(24) })
        .optional()
        .describe("IST hour window, from inclusive, to exclusive; 20–24 = after 8 pm"),
      hookType: z.array(z.enum(HOOK_TYPES)).optional(),
      audio: z.enum(["original", "licensed"]).optional().describe("licensed = trending/music audio"),
      language: z
        .enum(["hindi", "english", "hinglish"])
        .optional()
        .describe("hindi = Hindi-language captions in either script (includes Hinglish); hinglish = Roman-script Hindi only"),
      captionContains: z.string().optional(),
    })
    .optional(),
  groupBy: z.enum(GROUP_BYS).optional(),
  metrics: z.array(z.enum(METRICS)).min(1).default(["count", "medianViews"]),
  sort: z.object({ by: z.enum(["views", "ratio", "takenAt", "likes", "comments", "saves"]), dir: z.enum(["asc", "desc"]) }).optional(),
  limit: z.number().int().positive().max(50).optional(),
  compareTo: z.enum(["rest", "previousPeriod"]).optional(),
});

export type PostQuery = z.infer<typeof postQuerySchema>;

// ─── Posts the engine reads ─────────────────────────────────────────────────

export type QueryPost = Pick<
  Post,
  | "id"
  | "type"
  | "takenAt"
  | "caption"
  | "hookText"
  | "views"
  | "likes"
  | "comments"
  | "saves"
  | "ratio"
  | "lengthBucket"
  | "weekday"
  | "postedHour"
  | "hookType"
  | "audio"
  | "thumbnailUrl"
  | "permalink"
>;

const HINGLISH_MARKERS = /\b(hai|hain|mein|kya|nahi|karo|kar|wala|wali|bhi|aur|toh|sach|kaise|kyun|mera|meri|apna|yaar|bhai|ek|din)\b/gi;

/** Caption language: Devanagari → Hindi, Roman with Hindi words → Hinglish, else English. */
export function languageOf(caption: string): "hindi" | "english" | "hinglish" {
  const text = caption.replace(/[#@][\p{L}\p{N}_.]+/gu, "");
  const devanagari = (text.match(/[ऀ-ॿ]/g) ?? []).length;
  if (devanagari > 3) return "hindi";
  return (text.match(HINGLISH_MARKERS) ?? []).length >= 1 ? "hinglish" : "english";
}

// ─── Dates (IST) ────────────────────────────────────────────────────────────

const DAY = 86400_000;
const IST = 5.5 * 3600_000;
const istMidnight = (ymd: string) => Date.parse(`${ymd}T00:00:00Z`) - IST;
const istYmd = (t: number) => new Date(t + IST).toISOString().slice(0, 10);

export type Period = { from: number; to: number };

/** The query's period as [from, to) instants; defaults to the last 90 days. */
export function periodOf(q: PostQuery, now: Date): Period {
  const endOfToday = istMidnight(istYmd(now.getTime())) + DAY;
  const r = q.dateRange;
  if (r?.from || r?.to) {
    const from = r.from ? istMidnight(r.from) : endOfToday - 365 * DAY;
    const to = r.to ? istMidnight(r.to) + DAY : endOfToday;
    return { from, to: Math.min(to, endOfToday) };
  }
  return { from: endOfToday - (r?.lastDays ?? 90) * DAY, to: endOfToday };
}

const DATE_LABEL = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const DAY_ONLY = new Intl.DateTimeFormat("en-IN", { day: "numeric", timeZone: "Asia/Kolkata" });
const MONTH_ONLY = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "Asia/Kolkata" });

/** "1–31 Oct", or "28 Sep–27 Nov" across months. */
export function periodLabel(p: Period): string {
  const from = new Date(p.from);
  const to = new Date(p.to - 1);
  return MONTH_ONLY.format(from) === MONTH_ONLY.format(to)
    ? `${DAY_ONLY.format(from)}–${DAY_ONLY.format(to)} ${MONTH_ONLY.format(to)}`
    : `${DATE_LABEL.format(from)}–${DATE_LABEL.format(to)}`;
}

// ─── Running it ─────────────────────────────────────────────────────────────

type Filters = NonNullable<PostQuery["filters"]>;

function matches(p: QueryPost, f: Filters | undefined): boolean {
  if (!f) return true;
  if (f.type?.length && !f.type.includes(p.type)) return false;
  if (f.views?.gte != null && (p.views ?? -1) < f.views.gte) return false;
  if (f.views?.lte != null && (p.views ?? Infinity) > f.views.lte) return false;
  if (f.ratio?.gte != null && (p.ratio ?? -1) < f.ratio.gte) return false;
  if (f.ratio?.lte != null && (p.ratio ?? Infinity) > f.ratio.lte) return false;
  if (f.lengthBucket?.length && !f.lengthBucket.includes(p.lengthBucket as (typeof LENGTH_BUCKETS)[number])) return false;
  if (f.weekday?.length && !f.weekday.includes(p.weekday)) return false;
  if (f.postedHour) {
    const { from, to } = f.postedHour;
    const inWindow = from <= to ? p.postedHour >= from && p.postedHour < to : p.postedHour >= from || p.postedHour < to;
    if (!inWindow) return false;
  }
  if (f.hookType?.length && !f.hookType.includes(p.hookType as HookType)) return false;
  if (f.audio && p.audio !== f.audio) return false;
  if (f.language) {
    const lang = languageOf(p.caption);
    // "Hindi wale" means Hindi-language posts in either script.
    const ok = f.language === "hindi" ? lang === "hindi" || lang === "hinglish" : lang === f.language;
    if (!ok) return false;
  }
  if (f.captionContains && !p.caption.toLowerCase().includes(f.captionContains.toLowerCase())) return false;
  return true;
}

const inPeriod = (p: QueryPost, period: Period) => p.takenAt.getTime() >= period.from && p.takenAt.getTime() < period.to;

export type GroupStats = {
  label: string;
  count: number;
  medianViews: number | null;
  avgViews: number | null;
  medianRatio: number | null;
  engagementRate: number | null;
  commentRate: number | null;
  likes: number;
  comments: number;
  saves: number | null;
  postIds: string[];
  smallSample: boolean;
};

function statsOf(label: string, posts: QueryPost[]): GroupStats {
  const withViews = posts.filter((p) => p.views != null);
  const views = withViews.map((p) => p.views as number);
  const totalViews = views.reduce((a, b) => a + b, 0);
  const saves = posts.filter((p) => p.saves != null);
  return {
    label,
    count: posts.length,
    medianViews: median(views),
    avgViews: views.length ? totalViews / views.length : null,
    medianRatio: median(posts.filter((p) => p.ratio != null).map((p) => p.ratio as number)),
    engagementRate:
      totalViews > 0 ? withViews.reduce((s, p) => s + p.likes + p.comments, 0) / totalViews : null,
    commentRate: totalViews > 0 ? (withViews.reduce((s, p) => s + p.comments, 0) / totalViews) * 1000 : null,
    likes: posts.reduce((s, p) => s + p.likes, 0),
    comments: posts.reduce((s, p) => s + p.comments, 0),
    saves: saves.length ? saves.reduce((s, p) => s + (p.saves ?? 0), 0) : null,
    postIds: posts.map((p) => p.id),
    smallSample: posts.length < 3,
  };
}

const WEEKDAYS = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

function groupKey(p: QueryPost, by: GroupBy): { key: string; label: string; order: number } {
  switch (by) {
    case "type":
      return { key: p.type, label: { reel: "Reels", carousel: "Carousels", photo: "Photos" }[p.type], order: ["reel", "carousel", "photo"].indexOf(p.type) };
    case "lengthBucket":
      return { key: p.lengthBucket ?? "n/a", label: p.lengthBucket ?? "Not a reel", order: LENGTH_BUCKETS.indexOf(p.lengthBucket as never) };
    case "weekday":
      return { key: String(p.weekday), label: WEEKDAYS[p.weekday], order: p.weekday };
    case "postedHour": {
      const block = Math.floor(p.postedHour / 3) * 3;
      const h = (x: number) => `${x % 12 === 0 ? 12 : x % 12}${x < 12 || x === 24 ? "a" : "p"}`;
      return { key: String(block), label: `${h(block)}–${h(block + 3)}`, order: block };
    }
    case "hookType":
      return { key: p.hookType, label: HOOK_LABELS[p.hookType as HookType] ?? p.hookType, order: 0 };
    case "audio":
      return { key: p.audio ?? "none", label: p.audio === "licensed" ? "Trending audio" : p.audio === "original" ? "Original audio" : "No audio", order: 0 };
    case "language": {
      const lang = languageOf(p.caption);
      return { key: lang, label: lang[0].toUpperCase() + lang.slice(1), order: 0 };
    }
    case "week": {
      const start = istMidnight(istYmd(p.takenAt.getTime())) - ((p.weekday - 1) * DAY);
      return { key: String(start), label: `Week of ${DATE_LABEL.format(new Date(start))}`, order: start };
    }
    case "month":
      return { key: MONTH.format(p.takenAt), label: MONTH.format(p.takenAt), order: p.takenAt.getFullYear() * 12 + p.takenAt.getMonth() };
  }
}

export type QueryResult = {
  query: PostQuery;
  period: Period;
  /** Posts in the period before filters (the population). */
  scopeCount: number;
  /** Posts that matched every filter, best first. */
  matched: QueryPost[];
  groups: GroupStats[];
  /** For compareTo: groups[0] vs groups[1] on the primary metric. */
  comparison: { metric: Metric; a: number | null; b: number | null; ratio: number | null } | null;
  primaryMetric: Metric;
  warnings: string[];
};

const SORTERS: Record<NonNullable<PostQuery["sort"]>["by"], (p: QueryPost) => number> = {
  views: (p) => p.views ?? -1,
  ratio: (p) => p.ratio ?? -1,
  takenAt: (p) => p.takenAt.getTime(),
  likes: (p) => p.likes,
  comments: (p) => p.comments,
  saves: (p) => p.saves ?? -1,
};

export function runQuery(posts: QueryPost[], query: PostQuery, now: Date): QueryResult {
  const q = postQuerySchema.parse(query);
  const period = periodOf(q, now);
  const scope = posts.filter((p) => inPeriod(p, period));
  const matched = scope.filter((p) => matches(p, q.filters));
  const primaryMetric = q.metrics.find((m) => m !== "count") ?? "count";
  const warnings: string[] = [];

  const sorter = SORTERS[q.sort?.by ?? "views"];
  const dir = q.sort?.dir === "asc" ? 1 : -1;
  const ordered = [...matched].sort((a, b) => dir * (sorter(a) - sorter(b)));
  const limited = q.limit ? ordered.slice(0, q.limit) : ordered;

  let groups: GroupStats[];
  let comparison: QueryResult["comparison"] = null;

  if (q.compareTo === "rest") {
    const rest = scope.filter((p) => !matches(p, q.filters) && (!q.filters?.type || q.filters.type.includes(p.type)));
    groups = [statsOf(describeFilters(q.filters, { short: true }) || "Matched", matched), statsOf("Rest", rest)];
  } else if (q.compareTo === "previousPeriod") {
    const length = period.to - period.from;
    const previous = { from: period.from - length, to: period.from };
    const before = posts.filter((p) => inPeriod(p, previous) && matches(p, q.filters));
    groups = [statsOf(periodLabel(period), matched), statsOf(periodLabel(previous), before)];
  } else if (q.groupBy) {
    const by = q.groupBy;
    const buckets = new Map<string, { label: string; order: number; posts: QueryPost[] }>();
    for (const p of matched) {
      const { key, label, order } = groupKey(p, by);
      const bucket = buckets.get(key) ?? { label, order, posts: [] };
      bucket.posts.push(p);
      buckets.set(key, bucket);
    }
    const sortable = ["hookType", "audio", "language"].includes(by);
    groups = [...buckets.values()]
      .map((b) => ({ stats: statsOf(b.label, b.posts), order: b.order }))
      .sort((a, b) =>
        sortable
          ? (metricValue(b.stats, primaryMetric) ?? -1) - (metricValue(a.stats, primaryMetric) ?? -1)
          : a.order - b.order,
      )
      .map((g) => g.stats);
  } else {
    groups = [statsOf(describeFilters(q.filters, { short: true }) || "All posts", limited)];
  }

  if (groups.length >= 2 && (q.compareTo || false)) {
    const a = metricValue(groups[0], primaryMetric);
    const b = metricValue(groups[1], primaryMetric);
    comparison = { metric: primaryMetric, a, b, ratio: a != null && b != null && b > 0 ? Math.round((a / b) * 100) / 100 : null };
  }

  const small = groups.filter((g) => g.count > 0 && g.smallSample);
  if (matched.length === 0) warnings.push("No posts match these conditions in this period.");
  else if (small.length) {
    warnings.push(`Small sample: ${groups.map((g) => `${g.count}`).join(" vs ")} posts. Treat this as a hint, not a rule.`);
  }
  if (q.metrics.includes("saves") && groups.every((g) => g.saves == null)) {
    warnings.push("Instagram doesn't show public save counts for these posts.");
  }

  return { query: q, period, scopeCount: scope.length, matched: limited, groups, comparison, primaryMetric, warnings };
}

export function metricValue(g: GroupStats, metric: Metric): number | null {
  return metric === "count" ? g.count : (g[metric] as number | null);
}

// ─── Words for chips, tables and templates ──────────────────────────────────

export const METRIC_LABELS: Record<Metric, string> = {
  count: "Posts",
  medianViews: "Median views",
  avgViews: "Avg views",
  medianRatio: "Vs usual",
  engagementRate: "Engagement",
  commentRate: "Comments / 1K views",
  likes: "Likes",
  comments: "Comments",
  saves: "Saves",
};

const hourWord = (h: number) => (h === 0 || h === 24 ? "midnight" : `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "am" : "pm"}`);

/** "Reels · after 8 pm" — used for chips and group labels. */
export function describeFilters(f: Filters | undefined, opts: { short?: boolean } = {}): string {
  if (!f) return "";
  const parts: string[] = [];
  if (f.postedHour) {
    const { from, to } = f.postedHour;
    parts.push(to >= 24 ? `After ${hourWord(from)}` : from === 0 ? `Before ${hourWord(to)}` : `${hourWord(from)}–${hourWord(to)}`);
  }
  if (f.weekday?.length) {
    const set = [...f.weekday].sort().join(",");
    parts.push(set === "6,7" ? "Weekends" : set === "1,2,3,4,5" ? "Weekdays" : f.weekday.map((d) => WEEKDAYS[d]).join(", "));
  }
  if (f.hookType?.length) parts.push(f.hookType.map((h) => HOOK_LABELS[h]).join(", "));
  if (f.lengthBucket?.length) parts.push(f.lengthBucket.join(", "));
  if (f.audio) parts.push(f.audio === "licensed" ? "Trending audio" : "Original audio");
  if (f.language) parts.push(`${f.language[0].toUpperCase()}${f.language.slice(1)}`);
  if (f.views?.gte != null) parts.push(`${Math.round(f.views.gte / 1000)}K+ views`);
  if (f.ratio?.gte != null) parts.push(`${f.ratio.gte}×+ usual`);
  if (f.captionContains) parts.push(`"${f.captionContains}"`);
  if (!opts.short && f.type?.length) parts.unshift(f.type.map((t) => ({ reel: "Reels", carousel: "Carousels", photo: "Photos" })[t]).join(" & "));
  return parts.join(" · ");
}

const MONTH_LONG = new Intl.DateTimeFormat("en-IN", { month: "long", timeZone: "Asia/Kolkata" });

/** Chips for "Understood as": Analytics · October · Reels · After 8 pm vs rest · Median views. */
export function understoodChips(q: PostQuery, now: Date): string[] {
  const chips = ["Analytics"];
  if (q.account !== "me") chips.push(`@${q.account}`);
  const r = q.dateRange;
  if (r?.from && r?.to && r.from.slice(0, 7) === r.to.slice(0, 7) && r.from.endsWith("-01")) {
    chips.push(MONTH_LONG.format(new Date(istMidnight(r.from) + IST)));
  } else if (r?.from || r?.to) {
    chips.push(periodLabel(periodOf(q, now)));
  } else {
    chips.push(`Last ${r?.lastDays ?? 90} days`);
  }
  if (q.filters?.type?.length) chips.push(q.filters.type.map((t) => ({ reel: "Reels", carousel: "Carousels", photo: "Photos" })[t]).join(" & "));
  const f = describeFilters(q.filters, { short: true });
  if (f) chips.push(q.compareTo === "rest" ? `${f} vs rest` : f);
  if (q.compareTo === "previousPeriod") chips.push("vs previous period");
  if (q.groupBy) chips.push(`By ${q.groupBy === "hookType" ? "hook type" : q.groupBy === "lengthBucket" ? "length" : q.groupBy === "postedHour" ? "time of day" : q.groupBy}`);
  const metric = q.metrics.find((m) => m !== "count");
  if (metric) chips.push(METRIC_LABELS[metric]);
  if (q.limit) chips.push(`Top ${q.limit}`);
  return chips;
}
