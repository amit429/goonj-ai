/**
 * Page statistics for the "first read": counts, formats, top posts and the
 * best posting window. Pure functions — numbers come from code, never the model.
 */
import type { Post } from "@/generated/prisma/client";
import type { FirstRead, FirstReadPost } from "@/lib/onboarding/schemas";
import { median } from "./features";

export type ReadPost = Pick<
  Post,
  "id" | "type" | "caption" | "hookText" | "views" | "ratio" | "thumbnailUrl" | "permalink" | "postedHour" | "weekday"
>;

const pct = (part: number, total: number) => (total ? Math.round((part / total) * 100) : 0);
const titleOf = (p: ReadPost) => (p.hookText || p.caption).replace(/[#@][\p{L}\p{N}_.]+/gu, "").trim().slice(0, 48);

// ─── Stage: posts (pure numbers) ────────────────────────────────────────────

export function basicRead(posts: ReadPost[]): FirstRead {
  const reels = posts.filter((p) => p.type === "reel");
  const counts = { reel: reels.length, carousel: 0, photo: 0 };
  for (const p of posts) if (p.type !== "reel") counts[p.type]++;

  const topPosts: FirstReadPost[] = reels
    .filter((p) => p.ratio != null)
    .sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0))
    .slice(0, 5)
    .map((p) => ({
      id: p.id,
      title: titleOf(p),
      ratio: p.ratio ?? 0,
      views: p.views,
      thumbnailUrl: p.thumbnailUrl,
      permalink: p.permalink,
    }));

  return {
    postsRead: posts.length,
    reelsRead: reels.length,
    hooksRead: reels.filter((p) => p.hookText.length > 0).length,
    medianViews: median(reels.map((r) => r.views).filter((v): v is number => v != null)),
    formats: {
      reel: pct(counts.reel, posts.length),
      carousel: pct(counts.carousel, posts.length),
      photo: pct(counts.photo, posts.length),
    },
    topPosts,
  };
}

// ─── Stage: best time to post (pure numbers) ────────────────────────────────

const DAY_NAMES = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function hourLabel(h: number) {
  const hour = h % 24;
  const suffix = hour < 12 ? "am" : "pm";
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return { twelve, suffix };
}

function blockLabel(start: number) {
  const a = hourLabel(start);
  if (start + 3 === 24) return `${a.twelve} ${a.suffix}–midnight`;
  const b = hourLabel(start + 3);
  return a.suffix === b.suffix ? `${a.twelve}–${b.twelve} ${b.suffix}` : `${a.twelve} ${a.suffix}–${b.twelve} ${b.suffix}`;
}

/** Best 3-hour IST block by median ratio (≥ 3 reels), plus its strongest days. */
export function bestWindow(posts: ReadPost[]): FirstRead["bestWindow"] {
  const reels = posts.filter((p) => p.type === "reel" && p.ratio != null);
  if (reels.length < 8) return null;

  const blocks = new Map<number, ReadPost[]>();
  for (const r of reels) {
    const start = Math.floor(r.postedHour / 3) * 3;
    blocks.set(start, [...(blocks.get(start) ?? []), r]);
  }
  const overall = median(reels.map((r) => r.ratio as number)) ?? 1;
  const ranked = [...blocks.entries()]
    .filter(([, list]) => list.length >= 3)
    .map(([start, list]) => ({ start, list, m: median(list.map((r) => r.ratio as number)) ?? 0 }))
    .sort((a, b) => b.m - a.m);
  const best = ranked[0];
  if (!best) return null;

  const dayMedians = [1, 2, 3, 4, 5, 6, 7]
    .map((d) => ({ d, m: median(best.list.filter((r) => r.weekday === d).map((r) => r.ratio as number)) }))
    .filter((x): x is { d: number; m: number } => x.m != null)
    .sort((a, b) => b.m - a.m)
    .slice(0, 3)
    .sort((a, b) => a.d - b.d);
  const days = dayMedians.map((x) => DAY_NAMES[x.d]);
  const consecutive = dayMedians.every((x, i) => i === 0 || x.d === dayMedians[i - 1].d + 1);
  const dayLabel = days.length >= 3 && consecutive ? `${days[0]}–${days[days.length - 1]}` : days.join(", ");

  return {
    label: `${dayLabel ? `${dayLabel}, ` : ""}${blockLabel(best.start)}`,
    lift: Math.round((best.m / overall) * 10) / 10,
    posts: best.list.length,
  };
}
