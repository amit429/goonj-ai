/**
 * Features computed for every post (design doc § Insights engine).
 * Pure functions: numbers come from code, never from the model.
 */
import type { IgPost } from "@/lib/instagram/types";

export type LengthBucket = "<15s" | "15-30s" | "30-60s" | "60s+";

export type HookType =
  | "price"
  | "list"
  | "question"
  | "pov"
  | "how-to"
  | "myth-buster"
  | "challenge"
  | "statement";

export const HOOK_LABELS: Record<HookType, string> = {
  price: "Price first",
  list: "List",
  question: "Question",
  pov: "POV",
  "how-to": "How-to",
  "myth-buster": "Myth-buster",
  challenge: "Challenge",
  statement: "Statement",
};

export function lengthBucketOf(durationS: number | null): LengthBucket | null {
  if (durationS == null) return null;
  if (durationS < 15) return "<15s";
  if (durationS < 30) return "15-30s";
  if (durationS <= 60) return "30-60s";
  return "60s+";
}

/** Weekday (1 = Monday … 7 = Sunday) and hour (0–23) in IST. */
export function istParts(date: Date): { weekday: number; hour: number } {
  const ist = new Date(date.getTime() + 5.5 * 60 * 60 * 1000);
  const day = ist.getUTCDay(); // 0 = Sunday
  return { weekday: day === 0 ? 7 : day, hour: ist.getUTCHours() };
}

/** The first meaningful line of a caption — what the viewer reads first. */
export function hookTextOf(caption: string): string {
  const first = caption
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.length > 0 && !line.startsWith("#"));
  return (first ?? "").slice(0, 160);
}

/** Classifies the hook by pattern. Order matters: the most specific wins. */
export function hookTypeOf(hook: string): HookType {
  const text = hook.toLowerCase();
  if (/₹\s?\d|\brs\.?\s?\d|\b\d+\s?k\b.*(trip|budget|day|mein|in)|under\s?₹|\bunder\s\d/.test(text)) return "price";
  if (/\bmyth|\bnobody tells|\bstop (doing|believing)|\bis not\b|\bisn'?t\b|\bnahi hai\b|\boverrated\b(?!\?)/.test(text)) return "myth-buster";
  if (/\bi tried\b|\bfor \d+ days\b|\bchallenge\b|\b\d+ din\b/.test(text)) return "challenge";
  if (/^pov\b|\bpov:/.test(text)) return "pov";
  if (/\bhow to\b|\bkaise\b|\bguide\b|\bstep[- ]by[- ]step\b|\btutorial\b/.test(text)) return "how-to";
  if (/^\d+\s|\btop \d+|\b\d+ (things|places|mistakes|hacks|tips|reasons|foods|dishes)\b|\branked\b/.test(text)) return "list";
  if (/\?\s*$|^(why|what|ever|is|kya|kaun|kab|kyun|have you|would you)\b/.test(text)) return "question";
  return "statement";
}

export function hashtagCountOf(caption: string): number {
  return (caption.match(/#[\p{L}\p{N}_]+/gu) ?? []).length;
}

export function median(values: number[]): number | null {
  const sorted = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Baseline: median views of the account's last 30 reels. */
export function baselineViews(posts: Pick<IgPost, "type" | "views" | "takenAt">[]): number | null {
  const reels = posts
    .filter((p) => p.type === "reel" && p.views != null)
    .sort((a, b) => b.takenAt.getTime() - a.takenAt.getTime())
    .slice(0, 30);
  return median(reels.map((r) => r.views as number));
}

export type PostFeatures = {
  lengthBucket: LengthBucket | null;
  weekday: number;
  postedHour: number;
  hookType: HookType;
  hookText: string;
  captionLen: number;
  hashtagCount: number;
  ratio: number | null;
};

export function featuresOf(post: IgPost, baseline: number | null): PostFeatures {
  const { weekday, hour } = istParts(post.takenAt);
  const hookText = hookTextOf(post.caption);
  return {
    lengthBucket: post.type === "reel" ? lengthBucketOf(post.durationS) : null,
    weekday,
    postedHour: hour,
    hookType: hookTypeOf(hookText),
    hookText,
    captionLen: post.caption.length,
    hashtagCount: hashtagCountOf(post.caption),
    ratio:
      post.views != null && baseline && baseline > 0
        ? Math.round((post.views / baseline) * 100) / 100
        : null,
  };
}
