/**
 * Numbers for the Home dashboard. Pure functions over stored posts and
 * follower snapshots — numbers come from code, never from the model.
 * All days are IST calendar days.
 */
import type { Post } from "@/generated/prisma/client";
import { baselineViews, hookTextOf, median } from "./features";

export type HomePost = Pick<
  Post,
  | "id"
  | "type"
  | "takenAt"
  | "views"
  | "likes"
  | "comments"
  | "saves"
  | "ratio"
  | "caption"
  | "hookText"
  | "thumbnailUrl"
  | "permalink"
  | "weekday"
  | "postedHour"
>;

export type Snapshot = { capturedOn: Date; followers: number };

export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number];
/** Home opens on the last 30 days. */
export const DEFAULT_RANGE: Range = 30;

const DAY = 86400_000;
const IST_OFFSET = 5.5 * 3600_000;

/** Midnight IST (as a UTC instant) of the day `date` falls on. */
export function istDayStart(date: Date): number {
  const shifted = date.getTime() + IST_OFFSET;
  return shifted - (shifted % DAY) - IST_OFFSET;
}

const WEEKDAY = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "Asia/Kolkata" });
const WEEKDAY_LONG = new Intl.DateTimeFormat("en-IN", { weekday: "long", timeZone: "Asia/Kolkata" });
const DAY_MONTH = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

export const postTitle = (p: Pick<HomePost, "hookText" | "caption">) =>
  (p.hookText || hookTextOf(p.caption)).replace(/[#@][\p{L}\p{N}_.]+/gu, "").trim();

const reels = (posts: HomePost[]) => posts.filter((p) => p.type === "reel" && p.views != null);
const inWindow = (posts: HomePost[], from: number, to: number) =>
  posts.filter((p) => p.takenAt.getTime() >= from && p.takenAt.getTime() < to);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const pctChange = (now: number | null, before: number | null) =>
  now != null && before != null && before > 0 ? Math.round(((now - before) / before) * 1000) / 10 : null;

/** Splits [from, to) into `n` equal buckets and maps each through `fn`. */
function buckets<T>(from: number, to: number, n: number, fn: (start: number, end: number) => T): T[] {
  const size = (to - from) / n;
  return Array.from({ length: n }, (_, i) => fn(from + i * size, from + (i + 1) * size));
}

// ─── Stat cards ─────────────────────────────────────────────────────────────

export type Kpi = {
  value: number | null;
  /** Percentage change vs the previous period (or points, for rates). */
  change: number | null;
  changeUnit: "%" | "pt";
  /** Seven small bars across the period, oldest first. */
  spark: number[];
};

export type Kpis = {
  followers: Kpi & { delta: number | null };
  reelViews: Kpi & { usual: number | null };
  engagement: Kpi;
  saves: Kpi & { posts: number };
};

function followersAt(snapshots: Snapshot[], at: number): number | null {
  // Latest snapshot on or before `at`.
  const before = snapshots
    .filter((s) => s.capturedOn.getTime() <= at)
    .sort((a, b) => b.capturedOn.getTime() - a.capturedOn.getTime());
  return before[0]?.followers ?? null;
}

function engagementOf(list: HomePost[]): number | null {
  const views = sum(list.map((p) => p.views ?? 0));
  return views > 0 ? sum(list.map((p) => p.likes + p.comments)) / views : null;
}

export function kpis(posts: HomePost[], snapshots: Snapshot[], currentFollowers: number, range: Range, now: Date): Kpis {
  const end = istDayStart(now) + DAY;
  const start = end - range * DAY;
  const prevStart = start - range * DAY;
  const current = reels(inWindow(posts, start, end));
  const previous = reels(inWindow(posts, prevStart, start));

  const followersThen = followersAt(snapshots, start);
  const avgViews = (list: HomePost[]) => (list.length ? sum(list.map((p) => p.views ?? 0)) / list.length : null);
  const engagementNow = engagementOf(current);
  const engagementBefore = engagementOf(previous);
  const withSaves = inWindow(posts, start, end).filter((p) => p.saves != null);
  const savesBefore = inWindow(posts, prevStart, start).filter((p) => p.saves != null);
  const savesNow = withSaves.length ? sum(withSaves.map((p) => p.saves ?? 0)) : null;

  return {
    followers: {
      value: currentFollowers,
      delta: followersThen != null ? currentFollowers - followersThen : null,
      change: pctChange(currentFollowers, followersThen),
      changeUnit: "%",
      spark: buckets(start, end, 7, (_s, e) => followersAt(snapshots, e) ?? currentFollowers),
    },
    reelViews: {
      value: avgViews(current),
      usual: baselineViews(posts),
      change: pctChange(avgViews(current), avgViews(previous)),
      changeUnit: "%",
      spark: buckets(start, end, 7, (s, e) => sum(reels(inWindow(posts, s, e)).map((p) => p.views ?? 0))),
    },
    engagement: {
      value: engagementNow,
      change:
        engagementNow != null && engagementBefore != null
          ? Math.round((engagementNow - engagementBefore) * 1000) / 10
          : null,
      changeUnit: "pt",
      spark: buckets(start, end, 7, (s, e) => engagementOf(reels(inWindow(posts, s, e))) ?? 0),
    },
    saves: {
      value: savesNow,
      posts: withSaves.length,
      change: pctChange(savesNow, savesBefore.length ? sum(savesBefore.map((p) => p.saves ?? 0)) : null),
      changeUnit: "%",
      spark: buckets(start, end, 7, (s, e) => sum(inWindow(posts, s, e).map((p) => p.saves ?? 0))),
    },
  };
}

// ─── Reel views by day ──────────────────────────────────────────────────────

export type ViewsBar = { label: string; views: number; reels: number };
export type ViewsSeries = { bars: ViewsBar[]; total: number; takeaway: string | null };

/** Views of the reels posted in each day (7D, 30D) or week (90D). */
export function viewsByDay(posts: HomePost[], range: Range, now: Date): ViewsSeries {
  const end = istDayStart(now) + DAY;
  const start = end - range * DAY;
  const step = range === 90 ? 7 : 1;
  const count = Math.ceil(range / step);
  const all = reels(inWindow(posts, start, end));

  const bars = Array.from({ length: count }, (_, i) => {
    const from = start + i * step * DAY;
    const list = reels(inWindow(posts, from, from + step * DAY));
    const label =
      range === 7 ? WEEKDAY.format(new Date(from + IST_OFFSET)) : DAY_MONTH.format(new Date(from + IST_OFFSET));
    return { label, views: sum(list.map((p) => p.views ?? 0)), reels: list.length };
  });

  const total = sum(all.map((p) => p.views ?? 0));
  const top = [...all].sort((a, b) => (b.views ?? 0) - (a.views ?? 0))[0];
  const period = range === 7 ? "week" : range === 30 ? "month" : "quarter";
  const takeaway =
    top && total > 0 && all.length > 1
      ? `${WEEKDAY_LONG.format(top.takenAt)}'s "${postTitle(top)}" reel drove ${Math.round(((top.views ?? 0) / total) * 100)}% of the ${period}.`
      : null;
  return { bars, total, takeaway };
}

// ─── Best time to post ──────────────────────────────────────────────────────

export const HEAT_BLOCKS = [6, 9, 12, 15, 18, 21] as const;
export const HEAT_BLOCK_LABELS = ["6a", "9a", "12p", "3p", "6p", "9p"];

/** Hour (IST) → its 3-hour block; late night (0–5) counts with 9 pm. */
const blockOf = (hour: number) => (hour < 6 ? 21 : Math.floor(hour / 3) * 3);

export type HeatCell = { ratio: number | null; reels: number };

/** Median views-vs-usual by weekday (rows Mon–Sun) and 3-hour block. */
export function postingHeatmap(posts: HomePost[]): HeatCell[][] {
  const list = posts.filter((p) => p.type === "reel" && p.ratio != null);
  return [1, 2, 3, 4, 5, 6, 7].map((weekday) =>
    HEAT_BLOCKS.map((block) => {
      const cell = list.filter((p) => p.weekday === weekday && blockOf(p.postedHour) === block);
      return { ratio: median(cell.map((p) => p.ratio as number)), reels: cell.length };
    }),
  );
}

// ─── "For you" (phone feed) ─────────────────────────────────────────────────

export type FeedItem = {
  kind: "breakout" | "flop" | "competitor" | "best-time" | "deal" | "next";
  title: string;
  meta: string;
  permalink?: string;
};

export function forYou(
  own: HomePost[],
  competitors: { username: string; posts: HomePost[] }[],
  bestWindow: { label: string; lift: number } | null,
  now: Date,
  days: number = DEFAULT_RANGE,
): FeedItem[] {
  const items: FeedItem[] = [];
  const recent = reels(inWindow(own, now.getTime() - days * DAY, now.getTime() + DAY));

  const breakout = [...recent].filter((p) => (p.ratio ?? 0) >= 2).sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0))[0];
  if (breakout) {
    items.push({
      kind: "breakout",
      title: `Your "${postTitle(breakout)}" reel is at ${breakout.ratio?.toFixed(1)}× your usual views — make a part 2?`,
      meta: `${DAY_MONTH.format(breakout.takenAt)} · Insights`,
      permalink: breakout.permalink,
    });
  }

  const latest = [...reels(own)].sort((a, b) => b.takenAt.getTime() - a.takenAt.getTime())[0];
  if (latest && (latest.ratio ?? 1) <= 0.6) {
    items.push({
      kind: "flop",
      title: `Your last reel "${postTitle(latest)}" is at ${latest.ratio?.toFixed(1)}× your usual. Ask "Meri last reel kyun nahi chali?"`,
      meta: `${DAY_MONTH.format(latest.takenAt)} · Insights`,
      permalink: latest.permalink,
    });
  }

  const rival = competitors
    .flatMap((c) =>
      reels(inWindow(c.posts, now.getTime() - days * DAY, now.getTime() + DAY)).map((p) => ({ username: c.username, p })),
    )
    .filter(({ p }) => (p.ratio ?? 0) >= 2)
    .sort((a, b) => (b.p.ratio ?? 0) - (a.p.ratio ?? 0))[0];
  if (rival) {
    items.push({
      kind: "competitor",
      title: `@${rival.username}'s "${postTitle(rival.p)}" is at ${rival.p.ratio?.toFixed(1)}× their usual views`,
      meta: `Competitors · last ${days} days`,
      permalink: rival.p.permalink,
    });
  }

  if (bestWindow) {
    items.push({
      kind: "best-time",
      title: `Your best window is ${bestWindow.label}: ${bestWindow.lift.toFixed(1)}× your usual views`,
      meta: `Best time to post · last ${days} days`,
    });
  }
  return items;
}
