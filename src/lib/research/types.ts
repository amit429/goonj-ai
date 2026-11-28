import type { HookType } from "@/lib/insights/features";
import type { NicheCreator } from "@/lib/niche/rank";

export const SECTION_KINDS = ["creators", "top_reels", "hooks", "formats", "hashtags", "audio", "mine"] as const;
export type SectionKind = (typeof SECTION_KINDS)[number];
export const SECTION_TITLES: Record<SectionKind, string> = {
  creators: "Top creators",
  top_reels: "Top reels",
  hooks: "Hook patterns",
  formats: "Formats",
  hashtags: "Hashtags",
  audio: "Audio",
  mine: "Against your page",
};

/** What to look for on Instagram. */
export type NichePlan = {
  /** Shown to the creator, e.g. "Pune food creators" */
  label: string;
  keyword: string;
  hashtag: string;
  place: string | null;
  minFollowers: number | null;
  maxFollowers: number | null;
  show: SectionKind[];
};

export type Plan = {
  /** The question made clear, as the brief's title */
  title: string;
  /** A self-contained search question for the web part, or null when Instagram data is enough */
  web: { query: string } | null;
  niche: NichePlan | null;
  compareWithMine: boolean;
  /** Set only when the question is too vague to act on */
  clarify: string | null;
  by: "gemini" | "rules";
};

/** HikerAPI requests a niche scan costs when nothing is cached: 2 searches and up to 12 creators' reels. */
export const SCAN_REQUESTS = 14;

export const RESEARCH_STAGES = ["plan", "web", "niche", "mine", "answer"] as const;
export type ResearchStage = (typeof RESEARCH_STAGES)[number];
export type StageState = "pending" | "running" | "done" | "skipped" | "failed";
export type StageInfo = { state: StageState; note?: string; detail?: string; at?: number };
export type ResearchStages = Partial<Record<ResearchStage, StageInfo>>;

export type WebSource = { n: number; title: string; host: string; url: string };
export type WebResult = {
  /** The answer text with [n] markers after each supported statement */
  text: string;
  sources: WebSource[];
  queries: string[];
  by: "gemini" | "sample";
  searchedAt: string;
};

/** A piece of text, a citation to web sources, or a pointer to an Instagram section. */
export type Seg = { t: "text"; v: string } | { t: "cite"; n: number[] } | { t: "ig"; section: SectionKind };
export type AnswerTable = { headers: string[]; rows: { cells: string[]; sources: number[] }[] };
export type Answer = {
  short: Seg[];
  /** The one figure in the short answer to set in lime */
  highlight: string | null;
  points: Seg[][];
  table: AnswerTable | null;
  askNext: string[];
  by: "gemini" | "rules" | "sample";
};

/** A reel found while scanning a niche, scored against its own creator. */
export type ScanReel = {
  shortcode: string;
  creator: string;
  title: string;
  views: number;
  likes: number;
  comments: number;
  durationS: number | null;
  takenAt: string;
  hookType: HookType;
  audio: "original" | "licensed" | null;
  audioName: string | null;
  hashtags: string[];
  /** views ÷ the creator's median views over their last 12 reels */
  breakout: number;
  permalink: string;
};
export type NicheScan = {
  label: string;
  creators: NicheCreator[];
  reels: ScanReel[];
  scannedAt: string;
  source: "sample" | "hiker";
};

type Base = { title: string; /** What "top" means here, always stated */ basis: string; used: { creators: number; reels: number } };
export type Section =
  | (Base & { kind: "creators"; creators: NicheCreator[] })
  | (Base & { kind: "top_reels"; reels: ScanReel[] })
  | (Base & { kind: "hooks"; patterns: { type: HookType; label: string; reels: number; share: number; medianBreakout: number; examples: { title: string; creator: string; views: number; breakout: number; permalink: string }[] }[] })
  | (Base & { kind: "formats"; lengths: { label: string; reels: number; share: number; medianBreakout: number }[]; audio: { label: string; reels: number; share: number; medianBreakout: number }[] })
  | (Base & { kind: "hashtags"; tags: { tag: string; reels: number }[] })
  | (Base & { kind: "audio"; sounds: { name: string; reels: number; creators: number }[] })
  | (Base & { kind: "mine"; rows: { label: string; yours: string; niche: string }[]; lines: string[] });

export type LinkedItem = { kind: "idea" | "report" | "dump"; id: string; label: string; href: string };

export type BriefData = {
  id: string;
  question: string;
  title: string;
  status: "planning" | "awaiting" | "running" | "ready" | "failed";
  error: string | null;
  plan: Plan | null;
  stages: ResearchStages;
  web: WebResult | null;
  sections: Section[] | null;
  answer: Answer | null;
  linked: LinkedItem[];
  saved: boolean;
  schedule: "monthly" | null;
  nextRunAt: string | null;
  lastRunAt: string | null;
  createdAt: string;
  /** "sample" when the web part is a bundled sample, not real research */
  sample: boolean;
  /** Instagram data came from bundled sample creators */
  igSource: "sample" | "hiker" | null;
};
