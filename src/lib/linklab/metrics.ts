/**
 * The numbers in a Link Lab report. Pure functions over what was read:
 * the model never produces a number that appears on screen.
 */
import { median } from "@/lib/insights/features";
import type { CompareBasis, CompareRead, MediaSnap, UsualSnap } from "./types";

const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
export const perThousand = (count: number, views: number | null) => (views && views > 0 ? round((count / views) * 1000, 1) : null);

export type ReelMetrics = {
  views: number | null;
  usual: number | null;
  /** views ÷ the creator's usual (median of their recent reels) */
  ratio: number | null;
  /** 1 = their best of the reels read, n = the weakest */
  rank: { position: number; of: number } | null;
  engagement: number | null;
  likeRate: number | null;
  commentsPer1k: number | null;
  savesPer1k: number | null;
  sharesPer1k: number | null;
  ageDays: number;
  viewsPerDay: number | null;
  reachOfFollowers: number | null;
};

export function reelMetrics(media: MediaSnap, usual: UsualSnap | null, followers: number | null, now = new Date()): ReelMetrics {
  const views = media.views;
  const base = usual?.median ?? null;
  const ageDays = Math.max(0.5, (now.getTime() - new Date(media.takenAt).getTime()) / 86_400_000);
  // Rank among the creator's recent reels, this one included.
  let rank: ReelMetrics["rank"] = null;
  if (views != null && usual && usual.recent.length) {
    const others = usual.recent.filter((r) => r.shortcode !== media.shortcode).map((r) => r.views);
    rank = { position: others.filter((v) => v > views).length + 1, of: others.length + 1 };
  }
  return {
    views,
    usual: base,
    ratio: views != null && base ? round(views / base, 2) : null,
    rank,
    engagement: views ? round(((media.likes + media.comments) / views) * 100, 1) : null,
    likeRate: views ? round((media.likes / views) * 100, 1) : null,
    commentsPer1k: perThousand(media.comments, views),
    savesPer1k: media.saves != null ? perThousand(media.saves, views) : null,
    sharesPer1k: media.shares != null ? perThousand(media.shares, views) : null,
    ageDays: round(ageDays, 1),
    viewsPerDay: views != null ? Math.round(views / ageDays) : null,
    reachOfFollowers: views != null && followers ? round((views / followers) * 100, 0) : null,
  };
}

/** One of your reels, with what the comparison needs. */
export type MyReel = { shortcode: string; title: string; views: number | null; ratio: number | null; durationS: number | null; comments: number; hookType: string; permalink: string; hookAtS: number | null };

function basisOf(label: string, reels: MyReel[]): CompareBasis {
  const views = reels.map((r) => r.views).filter((v): v is number => v != null);
  const withViews = reels.filter((r) => r.views);
  const hooks = reels.map((r) => r.hookAtS).filter((v): v is number => v != null);
  return {
    label,
    reels: reels.length,
    medianViews: median(views),
    medianLength: median(reels.map((r) => r.durationS).filter((v): v is number => v != null)),
    commentsPer1k: withViews.length ? round((withViews.reduce((s, r) => s + r.comments, 0) / withViews.reduce((s, r) => s + (r.views ?? 0), 0)) * 1000, 1) : null,
    hookAtS: hooks.length ? round(hooks.reduce((a, b) => a + b, 0) / hooks.length, 1) : null,
    medianRatio: median(reels.map((r) => r.ratio).filter((v): v is number => v != null)),
  };
}

/**
 * Their reel against yours. "Yours" is your reels with the same kind of hook
 * when you have at least three; otherwise all your reels, and it says so.
 */
export function compareWithMine(args: {
  media: MediaSnap;
  metrics: ReelMetrics;
  hookAtS: number | null;
  hookLabel: string;
  mine: MyReel[];
  yourWindow: string | null;
  theirWindow: string | null;
}): CompareRead {
  const { media, metrics, hookAtS, hookLabel, mine, yourWindow, theirWindow } = args;
  const same = mine.filter((r) => r.hookType === media.hookType);
  const basis = same.length >= 3 ? basisOf(`your ${hookLabel.toLowerCase()} reels`, same) : basisOf("your reels", mine);
  const all = basisOf("your reels", mine);
  const pool = (same.length ? same : mine).filter((r) => r.views != null);
  const closest = [...pool]
    .sort((a, b) => Math.abs((a.durationS ?? 0) - (media.durationS ?? 0)) - Math.abs((b.durationS ?? 0) - (media.durationS ?? 0)) || (b.views ?? 0) - (a.views ?? 0))
    .slice(0, 3)
    .map((r) => ({ shortcode: r.shortcode, title: r.title, views: r.views, ratio: r.ratio, permalink: r.permalink, durationS: r.durationS }));
  return {
    basis,
    all,
    theirs: { views: media.views, ratio: metrics.ratio, length: media.durationS, commentsPer1k: metrics.commentsPer1k, hookAtS, hookLabel },
    closest,
    yourWindow,
    theirWindow,
    hookReads: mine.filter((r) => r.hookAtS != null).length,
  };
}

/** Plain, grounded takeaways from the comparison: every sentence is built from the numbers above. */
export function borrowFromCompare(c: CompareRead): string[] {
  const out: string[] = [];
  const t = c.theirs;
  const b = c.basis;
  if (t.hookAtS != null && b.hookAtS != null && b.hookAtS - t.hookAtS >= 0.5) out.push(`Their hook lands at ${t.hookAtS}s; yours average ${b.hookAtS}s. Try getting the price or the promise into the first second.`);
  if (t.length != null && b.medianLength != null && Math.abs(t.length - b.medianLength) >= 5) out.push(`${t.length}s long, against your usual ${Math.round(b.medianLength)}s${t.length < b.medianLength ? ": tighter" : ": more room to tell it"}.`);
  if (t.commentsPer1k != null && b.commentsPer1k != null && t.commentsPer1k > b.commentsPer1k * 1.25) out.push(`${t.commentsPer1k} comments per 1K views, against your ${b.commentsPer1k}. Look at what the reel asks people to do at the end.`);
  if (t.ratio != null && t.ratio >= 2) out.push(`It beat their own usual by ${t.ratio}×, so it is a breakout for them, not a normal reel.`);
  if (t.ratio != null && t.ratio < 0.8) out.push(`It did ${t.ratio}× their usual, so be careful copying it: it is a weaker reel for them.`);
  return out.slice(0, 4);
}

/** Their strongest and weakest hook types, from the reels read. */
export function hookMixOf(reels: { hookType: string; views: number }[]) {
  const by = new Map<string, number[]>();
  for (const r of reels) by.set(r.hookType, [...(by.get(r.hookType) ?? []), r.views]);
  return [...by.entries()]
    .map(([type, v]) => ({ type, reels: v.length, medianViews: Math.round(median(v) ?? 0) }))
    .sort((a, b) => b.medianViews - a.medianViews);
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const dayPart = (h: number) => (h < 5 ? "late night" : h < 12 ? "morning" : h < 17 ? "afternoon" : h < 21 ? "evening" : "night");

/** The day and time of day their reels do best in, e.g. "Sat evening"; null with too few reels to say. */
export function postingWindowOf(reels: { weekday: number; hour: number; views: number }[]): string | null {
  if (reels.length < 6) return null;
  const groups = new Map<string, number[]>();
  for (const r of reels) {
    const key = `${DAYS[r.weekday - 1]} ${dayPart(r.hour)}`;
    groups.set(key, [...(groups.get(key) ?? []), r.views]);
  }
  const best = [...groups.entries()].filter(([, v]) => v.length >= 2).sort((a, b) => (median(b[1]) ?? 0) - (median(a[1]) ?? 0))[0];
  return best ? best[0] : null;
}

export const windowOf = (weekday: number, hour: number) => `${DAYS[weekday - 1]} ${dayPart(hour)}`;
