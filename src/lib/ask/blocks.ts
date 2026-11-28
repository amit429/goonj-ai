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

export type Block =
  | { type: "understood"; intent: string; chips: string[] }
  | { type: "headline"; text: string; highlight?: string }
  | { type: "text"; text: string }
  | { type: "table"; columns: string[]; rows: (string | number)[][]; highlightRow?: number }
  | { type: "chart"; bars: { label: string; value: number; display: string; highlight?: boolean }[] }
  | { type: "reasons"; items: { title: string; detail: string }[] }
  | { type: "posts"; title: string; items: PostItem[] }
  | { type: "note"; text: string }
  | { type: "followups"; items: string[] }
  | { type: "confirm"; actionId: string; title: string; summary: string; status: "pending" | "yes" | "no" | "expired" }
  | { type: "notice"; tone: "info" | "success" | "soon"; title: string; text: string };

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
  durationS?: number;
  language?: string;
  fillersRemoved?: number;
  corrections?: number;
};
