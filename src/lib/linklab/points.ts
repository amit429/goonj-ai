/**
 * "What you asked for": the points a report answers. Chosen as chips, or said
 * out loud ("hook kitni jaldi aaya, comments ka mood, aur meri reels se compare karo").
 */
export const POINTS = [
  { id: "hook_timing", label: "Hook timing", hint: "How soon the hook lands, and what it is", words: /hook|shuru|kitni jaldi|pehle (?:\d+ )?second|opening|first (?:\d+ )?sec/ },
  { id: "comment_mood", label: "Comment mood", hint: "What people say, and what they ask for", words: /comment|mood|reaction|log kya|kya keh|audience|feedback/ },
  { id: "compare_mine", label: "Compare with my reels", hint: "Side by side with your own numbers", words: /compare|meri reels?|mere reels?|mujhse|mere se|apni reels?|meri .* se|vs my|with mine/ },
  { id: "views_vs_usual", label: "Views vs their usual", hint: "Was this a normal reel for them, or a breakout?", words: /views|usual|normal|average|baaki reels|breakout|kitne view|beat/ },
  { id: "audio_trend", label: "Audio & trend", hint: "The sound used, and whether it is original", words: /audio|music|song|gaana|sound|trend/ },
  { id: "caption_hashtags", label: "Caption & hashtags", hint: "First line, call to action, tags", words: /caption|hashtag|tags?\b|cta/ },
  { id: "posting_time", label: "Posting time", hint: "When it went up, against their usual and your best window", words: /posting|post kab|kab post|posted|\btime\b|samay|din ko|weekday/ },
] as const;

export type PointId = (typeof POINTS)[number]["id"];
export const POINT_IDS = POINTS.map((p) => p.id) as PointId[];
export const pointLabel = (id: string) => POINTS.find((p) => p.id === id)?.label ?? id;
export const isPoint = (v: string): v is PointId => (POINT_IDS as string[]).includes(v);

/** The points a report answers when the creator doesn't choose. */
export const DEFAULT_POINTS: PointId[] = ["hook_timing", "comment_mood", "compare_mine", "views_vs_usual"];

/** Points mentioned in what was said; empty when none were. */
export function parsePointsRules(text: string): PointId[] {
  const t = text.toLowerCase();
  return POINTS.filter((p) => p.words.test(t)).map((p) => p.id);
}
