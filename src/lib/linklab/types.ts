import { z } from "zod";
import type { HookType } from "@/lib/insights/features";
import type { MediaKind } from "@/lib/instagram/types";
import type { PointId } from "./points";

export const REPORT_TABS = ["summary", "metrics", "comments", "hook", "compare"] as const;
export type ReportTab = (typeof REPORT_TABS)[number];
export const TAB_LABELS: Record<ReportTab, string> = { summary: "Summary", metrics: "Metrics", comments: "Comments", hook: "Hook & script", compare: "Compare with me" };

export const STAGES = ["media", "owner", "comments", "video", "compare", "summary"] as const;
export type Stage = (typeof STAGES)[number];
export type StageState = "pending" | "running" | "done" | "skipped" | "failed";
export type StageInfo = {
  state: StageState;
  /** Plain words for the creator */
  note?: string;
  /** The technical part (HTTP status and what the provider said), for Diagnostics */
  detail?: string;
  /** Why it failed, as a code (UNAVAILABLE, OUT_OF_BALANCE…), so the screen can offer the right way out */
  code?: string;
  /** When this state was set (ms), so a stage stuck "running" can be told from one in progress */
  at?: number;
};
export type Stages = Partial<Record<Stage, StageInfo>>;

export type OwnerSnap = { username: string; fullName: string | null; followers: number; igUserId: string; profilePicUrl: string | null; verified: boolean };

/** The reel or post the report is about, as it was when read. */
export type MediaSnap = {
  shortcode: string;
  permalink: string;
  type: MediaKind;
  takenAt: string;
  caption: string;
  hookText: string;
  hookType: HookType;
  durationS: number | null;
  audio: "original" | "licensed" | null;
  audioName: string | null;
  thumbnailUrl: string | null;
  views: number | null;
  likes: number;
  comments: number;
  saves: number | null;
  shares: number | null;
  hashtags: string[];
  weekday: number;
  postedHour: number;
  igMediaId: string;
};

/** The creator's own recent reels: what "usual" means for them. */
export type UsualSnap = {
  median: number | null;
  reelsRead: number;
  recent: { shortcode: string; title: string; views: number; takenAt: string; hookType: HookType; durationS: number | null; comments: number; likes: number }[];
  /** Their hook types and how each performed, from the reels read. */
  hookMix: { type: HookType; reels: number; medianViews: number }[];
  /** Weekday/hour windows their reels go up in. */
  postingWindow: string | null;
};

export const MOODS = ["positive", "question", "negative", "other"] as const;
export type Mood = (typeof MOODS)[number];

export type CommentRow = { id: number; user: string; text: string; likes: number; mood: Mood; theme: string | null };
export type CommentTheme = { label: string; count: number; example: string; ids: number[] };
export type CommentsRead = {
  read: number;
  total: number;
  mood: Record<Mood, number>;
  themes: CommentTheme[];
  /** Comments that ask for something, most-liked first. */
  asks: { text: string; likes: number; user: string }[];
  rows: CommentRow[];
  by: "gemini" | "rules";
};

/** What reading the video produced. Estimates are named as such in the UI. */
export const videoReadSchema = z.object({
  hasSpeech: z.boolean(),
  language: z.string().describe("Main spoken language, e.g. Hinglish, Hindi, English; 'none' if there is no speech"),
  hookAtS: z.number().min(0).max(30).describe("Seconds from the first frame until the hook FIRST lands: the first moment any spoken or on-screen element gives a clear reason to stay. Not when the sentence ends."),
  hookLine: z.string().describe("The exact words, spoken or on screen, that form the hook"),
  hookKind: z.enum(["spoken", "on-screen", "both", "visual"]),
  hookType: z.enum(["price", "list", "question", "pov", "how-to", "myth-buster", "challenge", "statement"]),
  transcript: z.array(z.object({ from: z.number().min(0), to: z.number().min(0), text: z.string() })).max(16).describe("What is said, in order, with approximate times; empty if no speech"),
  onScreenText: z.array(z.object({ at: z.number().min(0), text: z.string() })).max(12).describe("Text overlays, with the second each appears"),
  structure: z.array(z.object({ from: z.number().min(0), to: z.number().min(0), label: z.enum(["Hook", "Setup", "Proof", "Payoff", "Ask", "Other"]), what: z.string() })).min(2).max(8).describe("How the reel is built, beat by beat"),
  shots: z.object({ cuts: z.number().int().min(0).describe("Approximate number of cuts"), style: z.string().describe("e.g. talking head with b-roll, screen recording, voiceover on footage"), setting: z.string() }),
  audio: z.object({ kind: z.enum(["talking", "voiceover", "music-only", "original-sound", "mixed"]), music: z.string().nullable().describe("Song or sound name only if it is clearly identifiable, else null"), description: z.string() }),
  cta: z.string().nullable().describe("The call to action, if any"),
  whyItWorks: z.array(z.string()).max(4).describe("Craft reasons this reel works, tied to what is visible or audible, no invented numbers"),
  hooksToBorrow: z.array(z.string()).max(3).describe("Reusable hook patterns, written generically so another creator can use them in their own words"),
});
export type VideoReadBody = z.infer<typeof videoReadSchema>;
export type VideoRead = VideoReadBody & { by: "gemini" | "sample"; videoSeconds?: number | null };

export type CompareBasis = { label: string; reels: number; medianViews: number | null; medianLength: number | null; commentsPer1k: number | null; hookAtS: number | null; medianRatio: number | null };
export type CompareRead = {
  /** What "yours" is measured on: your reels with the same hook type, or all your reels. */
  basis: CompareBasis;
  all: CompareBasis;
  theirs: { views: number | null; ratio: number | null; length: number | null; commentsPer1k: number | null; hookAtS: number | null; hookLabel: string };
  closest: { shortcode: string; title: string; views: number | null; ratio: number | null; permalink: string; durationS: number | null }[];
  yourWindow: string | null;
  theirWindow: string | null;
  /** Hook timing for your reels needs reads of your reels' videos; says how many were read. */
  hookReads: number;
};

export type SummaryRead = { text: string; highlight: string | null; by: "gemini" | "rules"; points: PointId[]; answers?: { question: string; answer: string }[] };

export type ReportData = {
  id: string;
  url: string;
  kind: "reel" | "post" | "profile";
  username: string | null;
  source: "sample" | "hiker";
  points: PointId[];
  questions: string[];
  status: "running" | "ready" | "failed";
  error: string | null;
  stages: Stages;
  saved: boolean;
  createdAt: string;
  media: MediaSnap | null;
  owner: OwnerSnap | null;
  usual: UsualSnap | null;
  comments: CommentsRead | null;
  video: VideoRead | null;
  compare: CompareRead | null;
  summary: SummaryRead | null;
};
