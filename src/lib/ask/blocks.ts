/**
 * Answer blocks (design doc § Answer blocks). Answers stream as typed blocks
 * so the web and phone layouts can arrange them differently. Shared by the
 * server (which builds them) and the client (which renders them).
 */

export type PostItem = {
  id: string;
  title: string;
  views: number | null;
  ratio: number | null;
  thumbnailUrl: string | null;
  permalink: string;
};

export type DumpIdea = { id: string; title: string; hook: string; format: string; pillar: string; basis: string };
export type DumpPlan = { id: string; goal: string; steps: string[]; timeframe: string | null };
export type DumpTodo = { id: string; text: string; due: string | null };
export type Angle = { id: string; title: string; description: string; tags: string[]; status: "open" | "kept" | "dropped" | "saved" };

export type Block =
  | {
      type: "dump";
      summary: string;
      ideas: DumpIdea[];
      plans: DumpPlan[];
      todos: DumpTodo[];
      questions: string[];
      research: string[];
      /** True once every idea, plan and to-do has been saved. */
      saved: boolean;
      /** Ids of the items already saved, so they can be locked while the rest stay selectable. */
      savedIds?: string[];
    }
  | { type: "angles"; items: Angle[] }
  | { type: "facts"; items: { label: string; value: string; sub: string }[] }
  | { type: "understood"; intent: string; chips: string[] }
  | { type: "headline"; text: string; highlight?: string }
  | { type: "text"; text: string }
  | { type: "table"; columns: string[]; rows: (string | number)[][]; highlightRow?: number }
  | { type: "chart"; bars: { label: string; value: number; display: string; highlight?: boolean }[] }
  | { type: "reasons"; items: { title: string; detail: string }[] }
  | { type: "posts"; title: string; items: PostItem[] }
  | { type: "note"; text: string }
  | { type: "followups"; items: string[] }
  | { type: "confirm"; actionId: string; title: string; summary: string; status: "pending" | "yes" | "no" | "expired" | "replaced"; yesLabel?: string }
  | { type: "notice"; tone: "info" | "success" | "soon"; title: string; text: string; action?: { label: string; href: string } };

/** "In this answer" (right panel on desktop). */
export type AnswerSources = {
  source: string;
  posts: string | null;
  synced: string | null;
  missing: string[];
};

/** Server-sent events from POST /api/ask. */
export type AskEvent =
  | { event: "thread"; data: { id: string; title: string } }
  | { event: "user"; data: { id: string; text: string; meta: UserMeta } }
  | { event: "status"; data: { label: string } }
  | { event: "block"; data: Block }
  | { event: "sources"; data: AnswerSources }
  | { event: "done"; data: { messageId: string } }
  | { event: "error"; data: { message: string } };

/** How a user turn was said, shown under the bubble ("Voice · 0:07 · Hinglish · 2 fillers removed"). */
export type UserMeta = {
  via: "voice" | "typed";
  /** The words as spoken, before cleaning (voice only). */
  raw?: string;
  /** Background carried into a new thread, e.g. the brain dump a question came from. */
  context?: string;
  durationS?: number;
  language?: string;
  fillersRemoved?: number;
  corrections?: number;
};
