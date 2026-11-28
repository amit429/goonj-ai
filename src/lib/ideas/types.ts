import { z } from "zod";

export const IDEA_STATUSES = ["idea", "scripting", "ready", "posted"] as const;
export type IdeaStatus = (typeof IDEA_STATUSES)[number];
export const STATUS_LABELS: Record<IdeaStatus, string> = { idea: "Idea", scripting: "Scripting", ready: "Ready", posted: "Posted" };

export const LANGS = ["hinglish", "hindi", "english"] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_LABELS: Record<Lang, string> = { hinglish: "Hinglish", hindi: "Hindi", english: "English" };

export const DURATIONS = [15, 30, 45, 60] as const;

/** Spoken Hinglish runs at roughly 2.6 words a second (30 s ≈ 75–80 words). */
export const WORDS_PER_SECOND = 2.6;
export const wordBudget = (durationS: number) => Math.round(durationS * WORDS_PER_SECOND);
export const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

export const beatSchema = z.object({
  from: z.number().min(0),
  to: z.number().min(1),
  say: z.string().min(1).describe("The words spoken to camera in this beat"),
  onScreen: z.string().describe("Short text overlay for this beat, or empty"),
});
export type Beat = z.infer<typeof beatSchema>;

/** Everything in a script that can be edited, and what the model must produce. */
export const scriptBodySchema = z.object({
  hook: z.string().min(3).describe("The first line, spoken in the first 3 seconds"),
  beats: z.array(beatSchema).min(3).max(8).describe("Timed beats that run back to back from 0 to the full duration"),
  shotList: z.array(z.string()).min(3).max(8).describe("Concrete shots a creator can film on a phone"),
  caption: z.string().min(3),
  keywords: z.array(z.string()).min(3).max(8),
  hashtags: z.array(z.string()).min(5).max(12),
  why: z.object({
    points: z.array(z.string()).max(3).describe("Why this should work, using only the creator's own data given"),
    sources: z.array(z.string()).describe("Ids (P1…, C1…) of the posts the points draw on"),
  }),
});
export type ScriptBody = z.infer<typeof scriptBodySchema>;

/** How a stored script is read back: tolerant, so an older or hand-edited row never breaks the page. */
export const storedBodySchema = z.object({
  hook: z.string(),
  beats: z.array(beatSchema),
  shotList: z.array(z.string()),
  caption: z.string(),
  keywords: z.array(z.string()),
  hashtags: z.array(z.string()),
  why: z.object({ points: z.array(z.string()).default([]), sources: z.array(z.string()).default([]) }).default({ points: [], sources: [] }),
});

/** What a voice edit can touch. Exactly one of these changes per edit. */
export type EditTarget =
  | { field: "hook" }
  | { field: "caption" }
  | { field: "keywords" }
  | { field: "hashtags" }
  | { field: "beat"; index: number }
  | { field: "onScreen"; index: number }
  | { field: "shot"; index: number };

export const editTargetSchema = z.discriminatedUnion("field", [
  z.object({ field: z.literal("hook") }),
  z.object({ field: z.literal("caption") }),
  z.object({ field: z.literal("keywords") }),
  z.object({ field: z.literal("hashtags") }),
  z.object({ field: z.literal("beat"), index: z.number().int().min(0).max(7) }),
  z.object({ field: z.literal("onScreen"), index: z.number().int().min(0).max(7) }),
  z.object({ field: z.literal("shot"), index: z.number().int().min(0).max(7) }),
]);

export const targetKey = (t: EditTarget) => ("index" in t ? `${t.field}:${t.index}` : t.field);
export const targetLabel = (t: EditTarget) =>
  t.field === "beat" ? `Beat ${t.index + 1}` : t.field === "onScreen" ? `Beat ${t.index + 1} on-screen text` : t.field === "shot" ? `Shot ${t.index + 1}` : t.field[0].toUpperCase() + t.field.slice(1);

export const ideaDraftSchema = z.object({
  title: z.string().describe("Short idea title in the creator's words"),
  hook: z.string().describe("A first-line hook"),
  format: z.string().describe("e.g. List · 45s, Day in the life, Comparison"),
  pillar: z.string().describe("One of the creator's pillars, or 'New direction'"),
  effort: z.enum(["Low effort", "Medium effort", "High effort"]),
  why: z.string().describe("One line: why it fits their page, from the data given"),
});
export type IdeaDraft = z.infer<typeof ideaDraftSchema>;

/** Hook patterns by how fast they get to the point; the script writer is told which work for this creator. */
export const hashtagsClean = (tags: string[]) => tags.map((t) => `#${t.replace(/^#+/, "").replace(/\s+/g, "")}`).filter((t) => t.length > 1);
