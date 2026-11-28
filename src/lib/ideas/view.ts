import type { IdeaStatus, Lang, ScriptBody } from "./types";

/** What the Ideas screens receive: plain, serialisable rows. */
export type IdeaCard = {
  id: string;
  title: string;
  hook: string;
  format: string;
  pillar: string;
  effort: string;
  origin: string;
  why: string;
  status: IdeaStatus;
  scriptId: string | null;
};
export type PlanCard = { id: string; goal: string; steps: string[]; timeframe: string | null };
export type TodoCard = { id: string; text: string; due: string | null; done: boolean };
export type HookCard = { id: string; text: string; ideaId: string | null; source: string };
export type ScriptRow = { id: string; ideaId: string; ideaTitle: string; hook: string; durationS: number; lang: Lang; version: number; status: string; updatedAt: string };
export type BoardData = { ideas: IdeaCard[]; plans: PlanCard[]; todos: TodoCard[]; hooks: HookCard[]; scripts: ScriptRow[]; pillars: string[] };

export type VersionRow = { version: number; change: string; createdAt: string };
export type ScriptView = ScriptBody & {
  id: string;
  ideaId: string;
  ideaTitle: string;
  ideaPillar: string;
  durationS: number;
  lang: Lang;
  version: number;
  status: string;
  versions: VersionRow[];
  /** Whether the hook is already in the user's saved hooks. */
  hookSaved: boolean;
};

export const ORIGIN_LABELS: Record<string, string> = { dump: "Brain dump", brainstorm: "Brainstorm", voice: "Spoken idea", niche: "Niche hook" };
