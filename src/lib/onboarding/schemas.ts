import { z } from "zod";
import { GOAL_OPTIONS, NICHE_IDS, NICHE_ROLES } from "./catalogue";

/** Shapes of everything onboarding saves (creator_profiles JSON columns). */

export const nicheChoiceSchema = z.object({ id: z.enum(NICHE_IDS), role: z.enum(NICHE_ROLES) });
export const nicheChoicesSchema = z.array(nicheChoiceSchema).max(8);
export type NicheChoice = z.infer<typeof nicheChoiceSchema>;

export const PILLAR_MAX_CHARS = 60;
export const PILLARS_MAX = 12;

/**
 * Tidies a content pillar from any source (speech, the profile read, typing):
 * single spaces, no trailing punctuation, and at most PILLAR_MAX_CHARS,
 * cut at a word boundary rather than rejected.
 */
export function cleanPillar(text: string): string {
  const tidy = text.replace(/\s+/g, " ").trim().replace(/[.,;:!?\-–—]+$/, "").trim();
  if (tidy.length <= PILLAR_MAX_CHARS) return tidy;
  const cut = tidy.slice(0, PILLAR_MAX_CHARS + 1);
  const atWord = cut.slice(0, cut.lastIndexOf(" "));
  return (atWord.length >= 20 ? atWord : cut.slice(0, PILLAR_MAX_CHARS)).trim();
}

/** Cleans, de-duplicates (case-insensitively) and caps a list of pillar names. */
export function cleanPillarList(labels: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const label of labels.map(cleanPillar)) {
    const key = label.toLowerCase();
    if (label.length < 2 || seen.has(key)) continue;
    seen.add(key);
    out.push(label);
  }
  return out.slice(0, PILLARS_MAX);
}

export const pillarSchema = z.object({
  label: z
    .string()
    .transform(cleanPillar)
    .pipe(z.string().min(2, "Content pillars need at least 2 characters.")),
  selected: z.boolean(),
});
export const pillarsSchema = z.array(pillarSchema).max(PILLARS_MAX, `Keep it to ${PILLARS_MAX} content pillars or fewer.`);
export type Pillar = z.infer<typeof pillarSchema>;

const oneOf = <T extends readonly [string, ...string[]]>(values: T) => z.enum(values);

export const goalsSchema = z.object({
  priorities: z.array(oneOf(GOAL_OPTIONS.priorities)).default([]),
  followerGoal: oneOf(GOAL_OPTIONS.followerGoal).nullable().default(null),
  cadence: oneOf(GOAL_OPTIONS.cadence).nullable().default(null),
  languages: z.array(oneOf(GOAL_OPTIONS.languages)).default([]),
  audience: z.array(oneOf(GOAL_OPTIONS.audience)).default([]),
  brandCategories: z.array(oneOf(GOAL_OPTIONS.brandCategories)).default([]),
});
export type Goals = z.infer<typeof goalsSchema>;
export const emptyGoals: Goals = goalsSchema.parse({});

export type FirstReadPost = {
  id: string;
  title: string;
  ratio: number;
  views: number | null;
  thumbnailUrl: string | null;
  permalink: string;
};

export type SimilarCreator = {
  username: string;
  fullName: string | null;
  followers: number | null;
  label: string | null;
  igUserId: string | null;
};

/** The "first read" of a page, built stage by stage on the Read profile step. */
import type { NicheCreator } from "@/lib/niche/rank";

/** The top creators of the niches the user chose, as ranked when they were found. */
export type TopCreators = { nicheIds: string[]; creators: NicheCreator[] };

export type FirstRead = {
  postsRead: number;
  reelsRead: number;
  hooksRead: number;
  medianViews: number | null;
  formats: { reel: number; carousel: number; photo: number };
  topPosts: FirstReadPost[];
  /** Filled by the themes stage. */
  summary?: { text: string; highlights: string[] };
  themes?: { label: string; share: number }[];
  pillars?: string[];
  language?: { primary: string; detail: string };
  suggestedNiches?: NicheChoice[];
  /** Filled by the rhythm stage. */
  bestWindow?: { label: string; lift: number; posts: number } | null;
  /** Filled on the Goals step, from the niches the user chose. */
  topCreators?: TopCreators;
  analysedWith?: "gemini" | "rules";
};
