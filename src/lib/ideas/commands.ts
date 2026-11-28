/**
 * Voice commands for the Ideas board: "Hostel food part 2 ko Ready mein daalo",
 * "Comedy wale ideas dikhao", "Sabse aasan idea kaunsa hai?". Pure functions:
 * idea matching and the no-key rule parser. Gemini handles freer speech.
 */
import { IDEA_STATUSES, type IdeaStatus, type Lang } from "./types";

export type BoardIdea = { id: string; title: string; status: IdeaStatus; pillar: string; effort: string; hook: string };
export type BoardTodo = { id: string; text: string; done: boolean };

export type BoardCommand =
  | { kind: "move"; ideaId: string; status: IdeaStatus }
  | { kind: "filter"; pillar: string | null }
  | { kind: "answer"; text: string; ideaIds: string[] }
  | { kind: "create_idea"; text: string }
  | { kind: "write_script"; ideaId: string; durationS: number | null; lang: Lang | null }
  | { kind: "todo_done"; todoId: string }
  | { kind: "add_todo"; text: string }
  | { kind: "unclear"; text: string };

const STOP = new Set(["ko", "ka", "ki", "ke", "me", "mein", "the", "and", "aur", "idea", "ideas", "ready", "scripting", "posted", "daalo", "dalo", "karo", "move", "wala", "wali", "number", "script", "likh", "likho", "banao", "bana", "do", "for", "to"]);
const tokens = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length >= 3 && !STOP.has(w));

/** The idea a spoken phrase points at: "idea 3", or the best word overlap with a title. */
export function matchIdea(ideas: BoardIdea[], phrase: string): BoardIdea | null {
  const ordinal = phrase.toLowerCase().match(/(?:idea|number|no\.?|#)\s*(\d{1,2})\b/);
  if (ordinal) return ideas[Number(ordinal[1]) - 1] ?? null;
  const want = new Set(tokens(phrase));
  if (want.size === 0) return null;
  let best: { idea: BoardIdea; score: number } | null = null;
  let tie = false;
  for (const idea of ideas) {
    const have = new Set(tokens(`${idea.title} ${idea.hook}`));
    const score = [...want].filter((w) => have.has(w) || [...have].some((h) => h.startsWith(w) || w.startsWith(h))).length;
    if (score === 0) continue;
    if (!best || score > best.score) { best = { idea, score }; tie = false; }
    else if (score === best.score) tie = true;
  }
  return best && !tie ? best.idea : null;
}

const STATUS_WORDS: [RegExp, IdeaStatus][] = [
  [/\bposted\b|\bpost ho gaya\b|\bdaal diya\b/, "posted"],
  [/\bready\b|\btaiyaar\b|\btayyar\b/, "ready"],
  [/\bscripting\b|\bscript mein\b/, "scripting"],
  [/\bidea (mein|me|column|stage)\b|\bwapas idea\b/, "idea"],
];

export function parseBoardCommandRules(text: string, ideas: BoardIdea[], todos: BoardTodo[]): BoardCommand {
  const t = text.toLowerCase().replace(/[“”"']/g, "").trim();
  const pillars = [...new Set(ideas.map((i) => i.pillar).filter(Boolean))];

  // "<idea> ko Ready mein daalo"
  if (/\b(daal|daalo|dalo|dal do|rakh|rakho|shift|move|mark|kar do)\b/.test(t)) {
    const target = STATUS_WORDS.find(([re]) => re.test(t))?.[1];
    if (target) {
      const idea = matchIdea(ideas, t.replace(/\b(ready|scripting|posted)\b/g, ""));
      if (idea) return { kind: "move", ideaId: idea.id, status: target };
    }
  }

  // "<idea> ka script likho, 30 second, Hinglish mein"
  if (/\bscript\b/.test(t) && /\b(likh|likho|banao|bana|write|create|chahiye)\b/.test(t)) {
    const idea = matchIdea(ideas, t);
    if (idea) {
      const secs = t.match(/\b(15|30|45|60)\s*(s\b|sec|second)/)?.[1];
      const lang: Lang | null = /\benglish\b/.test(t) ? "english" : /\bhindi\b/.test(t) ? "hindi" : /hinglish/.test(t) ? "hinglish" : null;
      return { kind: "write_script", ideaId: idea.id, durationS: secs ? Number(secs) : null, lang };
    }
  }

  // "Comedy wale ideas dikhao" / "sab dikhao"
  if (/\b(dikhao|show|filter)\b/.test(t)) {
    if (/\b(sab|all|saare|sabhi|clear|hatao)\b/.test(t)) return { kind: "filter", pillar: null };
    const wanted = tokens(t);
    const pillar = pillars.find((p) => tokens(p).some((w) => wanted.some((x) => w.startsWith(x) || x.startsWith(w))));
    if (pillar) return { kind: "filter", pillar };
  }

  // "Sabse aasan idea kaunsa hai?"
  if (/\b(aasan|asan|easiest|simple|low effort|sabse chhota)\b/.test(t) && /\?|kaunsa|which|kaun sa/.test(t)) {
    const easy = ideas.filter((i) => /low/i.test(i.effort) && i.status !== "posted");
    return easy.length
      ? { kind: "answer", text: `The easiest to shoot: ${easy.slice(0, 3).map((i) => `“${i.title}”`).join(", ")} (low effort).`, ideaIds: easy.slice(0, 3).map((i) => i.id) }
      : { kind: "answer", text: "None of your ideas is marked low effort yet.", ideaIds: [] };
  }

  // "Zostel ko reply wala to-do ho gaya"
  if (/\b(ho gaya|done|complete|pura|khatam)\b/.test(t)) {
    const open = todos.filter((x) => !x.done);
    const want = new Set(tokens(t));
    const hit = open.find((x) => tokens(x.text).some((w) => want.has(w)));
    if (hit) return { kind: "todo_done", todoId: hit.id };
  }

  if (/^(add|naya|new)?\s*(to-?do|task)\b|\b(yaad dila|remind me|karna hai ki)\b/.test(t)) return { kind: "add_todo", text: text.replace(/^(add|naya|new)\s*(to-?do|task)\s*:?\s*/i, "").trim() };

  return tokens(t).length >= 3 ? { kind: "create_idea", text } : { kind: "unclear", text };
}

export const isStatus = (v: string): v is IdeaStatus => (IDEA_STATUSES as readonly string[]).includes(v);

// ─── The script editor ──────────────────────────────────────────────────────

import { type EditTarget, DURATIONS } from "./types";

export type ScriptIntent =
  | { kind: "rewrite"; lang: Lang | null; durationS: number | null }
  | { kind: "edit"; target: EditTarget | null };

const ordinal = (s: string): number | null => {
  const n = s.match(/\b(\d{1,2})\b/);
  return n ? Number(n[1]) : null;
};

/**
 * What a spoken instruction on a script means: change the whole thing (another
 * language or length), or change one part. The part is named in the words
 * ("hook", "caption", "shot 3", "beat 2") or null when it must come from what
 * the creator selected.
 */
export function inferScriptIntent(text: string, counts: { beats: number; shots: number }): ScriptIntent {
  const t = text.toLowerCase();
  const part = /\b(hook|caption|keyword|hashtag|tags|shot|beat|line)\b/.test(t);

  const secs = t.match(/\b(15|30|45|60)\s*(s\b|sec|second)/)?.[1];
  const lang: Lang | null = /english version|in english|english mein|english me\b/.test(t) ? "english" : /hindi version|in hindi|hindi mein|hindi me\b/.test(t) ? "hindi" : /hinglish version|in hinglish|hinglish mein/.test(t) ? "hinglish" : null;
  if (!part && (lang || (secs && (DURATIONS as readonly number[]).includes(Number(secs))))) {
    return { kind: "rewrite", lang, durationS: secs ? Number(secs) : null };
  }

  if (/\bhook\b/.test(t)) return { kind: "edit", target: { field: "hook" } };
  if (/\bcaption\b/.test(t)) return { kind: "edit", target: { field: "caption" } };
  if (/\bkeywords?\b/.test(t)) return { kind: "edit", target: { field: "keywords" } };
  if (/\bhashtags?\b|\btags\b/.test(t)) return { kind: "edit", target: { field: "hashtags" } };
  const shot = t.match(/\bshot\s*(\d{1,2})\b/);
  if (shot) return { kind: "edit", target: { field: "shot", index: Math.min(Math.max(Number(shot[1]), 1), counts.shots) - 1 } };
  const beat = t.match(/\b(?:beat|line|part)\s*(\d{1,2})\b/);
  if (beat) return { kind: "edit", target: { field: "beat", index: Math.min(Math.max(ordinal(beat[0]) ?? 1, 1), counts.beats) - 1 } };
  return { kind: "edit", target: null };
}
