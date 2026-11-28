/**
 * Reading comments: mood and themes. The rules here are the no-key path and
 * the safety net; Gemini does the same job better on live data. Counts are
 * always made in code from labels, never taken from the model's say-so.
 */
import { type CommentRow, type CommentsRead, type CommentTheme, MOODS, type Mood } from "./types";

export type RawComment = { user: string; text: string; likes: number };

const NEGATIVE = /\b(fake|scam|bakwas|bekar|jhooth|jhoot|nahi hota|nahi ho sakta|impossible|overrated|cringe|waste|loot|copy|useless|worst|flop|boring|clickbait|jhutha)\b|possible nahi|nahi possible|sach mein\?|kaise hoga/i;
const QUESTION = /\?|\b(kaise|kahan|kitna|kitne|kab|kaun|kyun|how|where|which|when|price|cost|link|bhejo|bhej do|send|share|naam|name|details|itinerary|location|address|batao|bata do|dm)\b/i;
const POSITIVE = /[❤️🔥😍👏💯🙌🥰😂🤩👌]|\b(amazing|awesome|mast|badiya|zabardast|love|great|best|nice|superb|wow|thanks|thank you|shukriya|sahi|beautiful|helpful|kamaal|ekdum|gazab|shandar|op)\b/i;

export function classifyMood(text: string): Mood {
  if (NEGATIVE.test(text)) return "negative";
  if (QUESTION.test(text)) return "question";
  if (POSITIVE.test(text)) return "positive";
  return "other";
}

/** Themes the rules can recognise, most specific first. */
const THEMES: { label: string; test: RegExp }[] = [
  { label: "Wants the details", test: /itinerary|details|plan\b|bhejo|bhej do|send me|dm\b|link\b|pdf|guide/i },
  { label: "Doubts the price or claim", test: /possible nahi|nahi ho sakta|nahi hota|jhooth|fake|too cheap|kaise hoga|really\?|sach\?/i },
  { label: "Tagging friends", test: /@\w+|chal yaar|chalte hain|chalo|tag/i },
  { label: "Asks about places or stays", test: /hostel|hotel|stay|kahan|naam|location|address|where|which place/i },
  { label: "Wants a part 2", test: /part 2|part two|next|series|aur banao|more such|more videos/i },
  { label: "Praise", test: /[❤️🔥😍👏💯🙌🥰🤩]|amazing|awesome|mast|badiya|zabardast|love|great|best|nice|superb|wow|kamaal|shandar/i },
];

export function ruleTheme(text: string): string | null {
  return THEMES.find((t) => t.test.test(text))?.label ?? null;
}

export function ruleLabel(raw: RawComment[]): { rows: CommentRow[] } {
  return { rows: raw.map((c, id) => ({ id, user: c.user, text: c.text, likes: c.likes, mood: classifyMood(c.text), theme: ruleTheme(c.text) })) };
}

const MAX_THEMES = 6;

/** Counts and examples from the labelled comments. */
export function buildCommentsRead(rows: CommentRow[], total: number, by: "gemini" | "rules"): CommentsRead {
  const mood = Object.fromEntries(MOODS.map((m) => [m, 0])) as Record<Mood, number>;
  for (const r of rows) mood[r.mood]++;

  const byTheme = new Map<string, CommentRow[]>();
  for (const r of rows) if (r.theme) byTheme.set(r.theme, [...(byTheme.get(r.theme) ?? []), r]);
  const themes: CommentTheme[] = [...byTheme.entries()]
    .map(([label, members]) => {
      const best = [...members].sort((a, b) => b.likes - a.likes || b.text.length - a.text.length)[0];
      return { label, count: members.length, example: best.text.slice(0, 120), ids: members.map((m) => m.id) };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, MAX_THEMES);

  const asks = rows
    .filter((r) => r.mood === "question")
    .sort((a, b) => b.likes - a.likes)
    .slice(0, 8)
    .map((r) => ({ text: r.text.slice(0, 160), likes: r.likes, user: r.user }));

  return { read: rows.length, total: Math.max(total, rows.length), mood, themes, asks, rows, by };
}

/** How many comments a report can read: the default, and the bigger samples offered afterwards. */
export const COMMENT_SIZES = [30, 100, 300] as const;
export const COMMENTS_PER_REQUEST = 15;

/**
 * HikerAPI returns 15 comments per request, and pages already read are cached.
 * So reading up to `limit` when `already` are in hand costs only the new pages.
 */
export function commentRequests(limit: number, already: number): number {
  return Math.max(0, Math.ceil(limit / COMMENTS_PER_REQUEST) - Math.ceil(already / COMMENTS_PER_REQUEST));
}

export const pct = (n: number, of: number) => (of > 0 ? Math.round((n / of) * 100) : 0);
