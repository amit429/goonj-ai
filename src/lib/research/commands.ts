/**
 * What a creator says while looking at a brief: an action on it, or a new
 * question (which is researched with this brief as context).
 */
export type BriefCommand = { kind: "ideas" } | { kind: "save" } | { kind: "schedule" } | { kind: "new"; text: string };

export function parseBriefCommand(text: string): BriefCommand {
  const t = text.toLowerCase().replace(/[“”"']/g, "").trim();
  if (/\bideas?\b/.test(t) && /(bana|banao|do\b|de do|chahiye|nikalo|turn|for me|mere liye)/.test(t) && t.split(/\s+/).length <= 10) return { kind: "ideas" };
  if (/(har|every) (mahine|month)|monthly|re-?run (every|har)|schedule/.test(t)) return { kind: "schedule" };
  if (/\bsave\b|library mein|saved? karo/.test(t) && t.split(/\s+/).length <= 6) return { kind: "save" };
  return { kind: "new", text };
}

/** The same question, written the same way, so repeats are recognised. */
export const normaliseQuestion = (q: string) => q.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
