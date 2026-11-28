/**
 * Preset questions (design doc § Insights engine): one tap or one sentence.
 * Pure functions over stored posts; the wording says "posts like this did
 * better", never "this caused it".
 */
import { HOOK_LABELS, median, type HookType } from "./features";
import { bestWindow } from "./profile-stats";
import type { QueryPost } from "./query";

const MIN_SIDE = 3;

const reels = (posts: QueryPost[]) =>
  posts.filter((p) => p.type === "reel" && p.views != null && p.ratio != null);

export const titleOf = (p: Pick<QueryPost, "hookText" | "caption">) =>
  (p.hookText || p.caption.split("\n")[0]).replace(/[#@][\p{L}\p{N}_.]+/gu, "").trim().slice(0, 70);

const hourWord = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "am" : "pm"}`;
const slotOf = (hour: number) => (hour >= 19 || hour < 2 ? "evening" : hour < 12 ? "morning" : "afternoon");
const SLOT_WORDS: Record<string, string> = { evening: "after 7 pm", morning: "before noon", afternoon: "between noon and 7 pm" };

// ─── "Meri last reel kyun nahi chali?" ──────────────────────────────────────

export type Reason = {
  feature: "slot" | "hook" | "length" | "audio";
  title: string;
  detail: string;
  /** How much worse posts like this did, e.g. -0.45 = 45% lower median. */
  effect: number;
  postIds: string[];
};

export type ExplainResult = {
  target: QueryPost;
  ratio: number;
  usual: number | null;
  flopped: boolean;
  reasons: Reason[];
  top: QueryPost[];
  bestWindow: ReturnType<typeof bestWindow> | null;
  enoughData: boolean;
};

type Feature = {
  key: Reason["feature"];
  value: (p: QueryPost) => string | null;
  describe: (targetValue: string, topShare: number, topCount: number, withM: number, withoutM: number, n: [number, number]) => { title: string; detail: string };
};

const FEATURES: Feature[] = [
  {
    key: "slot",
    value: (p) => slotOf(p.postedHour),
    describe: (v, share, top, withM, withoutM, n) => ({
      title: `Posted ${SLOT_WORDS[v]}`,
      detail: `Only ${Math.round(share * top)} of your top ${top} reels went up ${SLOT_WORDS[v]}. Reels posted then got ${withM.toFixed(1)}× your usual vs ${withoutM.toFixed(1)}× at other times (${n[0]} vs ${n[1]} reels).`,
    }),
  },
  {
    key: "hook",
    value: (p) => p.hookType,
    describe: (v, share, top, withM, withoutM, n) => ({
      title: `${HOOK_LABELS[v as HookType] ?? v} hook`,
      detail: `${Math.round(share * top)} of your top ${top} reels open this way. ${HOOK_LABELS[v as HookType] ?? v} hooks got ${withM.toFixed(1)}× your usual vs ${withoutM.toFixed(1)}× for other hooks (${n[0]} vs ${n[1]} reels).`,
    }),
  },
  {
    key: "length",
    value: (p) => p.lengthBucket,
    describe: (v, share, top, withM, withoutM, n) => ({
      title: `Length ${v}`,
      detail: `${Math.round(share * top)} of your top ${top} reels are ${v}. Reels this long got ${withM.toFixed(1)}× your usual vs ${withoutM.toFixed(1)}× for other lengths (${n[0]} vs ${n[1]} reels).`,
    }),
  },
  {
    key: "audio",
    value: (p) => p.audio,
    describe: (v, share, top, withM, withoutM, n) => ({
      title: v === "licensed" ? "Trending audio" : "Original audio",
      detail: `${Math.round(share * top)} of your top ${top} reels use ${v === "licensed" ? "trending" : "original"} audio. Those got ${withM.toFixed(1)}× your usual vs ${withoutM.toFixed(1)}× otherwise (${n[0]} vs ${n[1]} reels).`,
    }),
  },
];

/** Compares the latest reel with the account's top 10; returns the two strongest reasons. */
export function explainLastReel(posts: QueryPost[], usual: number | null): ExplainResult | null {
  const list = reels(posts).sort((a, b) => b.takenAt.getTime() - a.takenAt.getTime());
  const target = list[0];
  if (!target) return null;
  const others = list.slice(1);
  const top = [...others].sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0)).slice(0, 10);
  const enoughData = list.length >= 8;

  const reasons: Reason[] = [];
  if (enoughData) {
    for (const feature of FEATURES) {
      const value = feature.value(target);
      if (value == null) continue;
      const topShare = top.filter((p) => feature.value(p) === value).length / Math.max(top.length, 1);
      const withV = others.filter((p) => feature.value(p) === value);
      const without = others.filter((p) => feature.value(p) !== value);
      if (withV.length < MIN_SIDE || without.length < MIN_SIDE) continue;
      const withM = median(withV.map((p) => p.ratio as number)) ?? 0;
      const withoutM = median(without.map((p) => p.ratio as number)) ?? 0;
      if (withoutM <= 0) continue;
      const effect = withM / withoutM - 1;
      if (topShare <= 0.3 && effect <= -0.3) {
        reasons.push({
          feature: feature.key,
          ...feature.describe(value, topShare, top.length, withM, withoutM, [withV.length, without.length]),
          effect,
          postIds: withV.map((p) => p.id),
        });
      }
    }
  }
  reasons.sort((a, b) => a.effect - b.effect);

  return {
    target,
    ratio: target.ratio ?? 0,
    usual,
    flopped: (target.ratio ?? 1) < 0.8,
    reasons: reasons.slice(0, 2),
    top: top.slice(0, 3),
    bestWindow: bestWindow(posts) ?? null,
    enoughData,
  };
}

// ─── "Kab post karun?" ──────────────────────────────────────────────────────

export type SlotStat = { label: string; reels: number; ratio: number };

export function bestPostingTime(posts: QueryPost[]): { slots: SlotStat[]; window: ReturnType<typeof bestWindow> | null } {
  const list = reels(posts);
  const blocks = new Map<number, QueryPost[]>();
  for (const p of list) {
    const block = Math.floor(p.postedHour / 3) * 3;
    blocks.set(block, [...(blocks.get(block) ?? []), p]);
  }
  const slots = [...blocks.entries()]
    .filter(([, l]) => l.length >= MIN_SIDE)
    .map(([block, l]) => ({
      label: `${hourWord(block)}–${block + 3 >= 24 ? "midnight" : hourWord(block + 3)}`,
      reels: l.length,
      ratio: Math.round((median(l.map((p) => p.ratio as number)) ?? 0) * 100) / 100,
    }))
    .sort((a, b) => b.ratio - a.ratio);
  return { slots, window: bestWindow(posts) ?? null };
}

// ─── "Kaunsa format chal raha hai?" ─────────────────────────────────────────

export type FormatStat = { label: string; posts: number; medianViews: number | null; ratio: number | null; engagement: number | null };

export function bestFormat(posts: QueryPost[], followers: number): { formats: FormatStat[]; lengths: FormatStat[] } {
  const engagementOf = (l: QueryPost[]) => {
    const views = l.reduce((s, p) => s + (p.views ?? 0), 0);
    const interactions = l.reduce((s, p) => s + p.likes + p.comments, 0);
    // Reels: per view. Photos and carousels have no public views: per follower.
    return views > 0 ? interactions / views : followers > 0 && l.length ? interactions / l.length / followers : null;
  };
  const stat = (label: string, l: QueryPost[]): FormatStat => ({
    label,
    posts: l.length,
    medianViews: median(l.filter((p) => p.views != null).map((p) => p.views as number)),
    ratio: median(l.filter((p) => p.ratio != null).map((p) => p.ratio as number)),
    engagement: engagementOf(l),
  });
  const formats = (["reel", "carousel", "photo"] as const)
    .map((t) => stat({ reel: "Reels", carousel: "Carousels", photo: "Photos" }[t], posts.filter((p) => p.type === t)))
    .filter((f) => f.posts > 0);
  const lengths = (["<15s", "15-30s", "30-60s", "60s+"] as const)
    .map((b) => stat(b, reels(posts).filter((p) => p.lengthBucket === b)))
    .filter((f) => f.posts > 0);
  return { formats, lengths };
}

// ─── "Competitors is hafte kya post kar rahe hain?" ─────────────────────────

export type CompetitorPick = { username: string; post: QueryPost; ratio: number };

/** Each tracked account's best post of the window, ranked by its own usual. */
export function competitorTopPosts(
  accounts: { username: string; posts: QueryPost[] }[],
  days: number,
  now: Date,
): CompetitorPick[] {
  const since = now.getTime() - days * 86400_000;
  return accounts
    .flatMap((a) => {
      const best = reels(a.posts)
        .filter((p) => p.takenAt.getTime() >= since)
        .sort((x, y) => (y.ratio ?? 0) - (x.ratio ?? 0))[0];
      return best ? [{ username: a.username, post: best, ratio: best.ratio ?? 0 }] : [];
    })
    .sort((a, b) => b.ratio - a.ratio);
}
