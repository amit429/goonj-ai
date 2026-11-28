import { z } from "zod";
import { GOAL_OPTIONS, NICHE_IDS, NICHE_ROLES } from "./catalogue";

/** Shapes of everything onboarding saves (creator_profiles JSON columns). */

export const nicheChoiceSchema = z.object({ id: z.enum(NICHE_IDS), role: z.enum(NICHE_ROLES) });
export const nicheChoicesSchema = z.array(nicheChoiceSchema).max(8);
export type NicheChoice = z.infer<typeof nicheChoiceSchema>;

export const pillarSchema = z.object({ label: z.string().trim().min(2).max(80), selected: z.boolean() });
export const pillarsSchema = z.array(pillarSchema).max(12);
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
  /** Filled by the similar-creators stage. */
  similar?: SimilarCreator[];
  analysedWith?: "gemini" | "rules";
};
