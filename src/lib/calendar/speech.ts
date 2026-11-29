import { parseDay, plusDays, todayKey } from "@/lib/deals/money";
import { dayLong, istKeyOf, weekdayOf } from "./dates";
import type { CalItem, CalOp, EventKind } from "./types";

const NUM_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, ek: 1, do: 2, teen: 3, char: 4, paanch: 5 };
const WEEKDAY_WORDS: [string, number][] = [["sun", 0], ["mon", 1], ["tue", 2], ["wed", 3], ["thu", 4], ["fri", 5], ["sat", 6]];
const WEEKDAY_RE = /\b(mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?s?\b/gi;
const PART_OF_DAY: [RegExp, string][] = [[/\b(mornings?|subah|savere)\b/i, "10:00"], [/\b(afternoons?|dopahar)\b/i, "14:00"], [/\b(evenings?|shaam)\b/i, "19:00"], [/\b(nights?|raat)\b/i, "21:00"]];

/** "7:30 pm", "19:30", "4 baje", "at 6" → "HH:MM". Dates like "18th" are not times. */
export function parseTime(text: string): string | null {
  const t = text.toLowerCase();
  const m = t.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|baje|bje)\b/) ?? t.match(/\b(\d{1,2}):(\d{2})\b/) ?? t.match(/\bat\s+(\d{1,2})(?::(\d{2}))?\b/);
  if (m) {
    let h = Number(m[1]);
    const min = Number(m[2] ?? 0);
    const suffix = m[3];
    if (suffix === "pm" && h < 12) h += 12;
    if (suffix === "am" && h === 12) h = 0;
    // "4 baje" with no am/pm: evenings read as pm for 1-7.
    if (suffix === "baje" || suffix === "bje") { if (h >= 1 && h <= 7) h += 12; }
    if (h <= 23 && min <= 59) return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
  }
  for (const [re, hhmm] of PART_OF_DAY) if (re.test(t)) return hhmm;
  return null;
}

const kindOf = (t: string): EventKind => (/\b(shoot|shooting|record|recording|filming|film)\b/i.test(t) ? "shoot" : /\b(post|upload|publish|reel|story|stories|carousel|go live|live)\b/i.test(t) ? "post" : "other");
const formatOf = (t: string) => (/\bstor(y|ies)\b/i.test(t) ? "Story" : /\bcarousel\b/i.test(t) ? "Carousel" : /\breels?\b/i.test(t) ? "Reel" : "");

const STRIP = new RegExp(
  [
    "\\b(?:at\\s+)?\\d{1,2}(?::\\d{2})?\\s*(?:am|pm|baje|bje)\\b", "\\b\\d{1,2}:\\d{2}\\b",
    "\\b(?:morning|subah|afternoon|dopahar|evening|shaam|night|raat)s?\\b",
    "\\b(?:aaj|today|kal|tomorrow|parso|parson|next|agle|agla|this|every)\\b",
    "\\b\\d{1,2}(?:st|nd|rd|th)?\\s*(?:of\\s*)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\b",
    "\\b(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?s?\\b",
    "\\b(?:add|schedule|put|plan|set|book|block|calendar|mein|me|pe|par|hai|ka|ki|ko|karna|karo|please|a|an|the|on|for|and|aur|to|of)\\b",
    "[,.;:—-]",
  ].join("|"), "gi");

function titleFrom(text: string, kind: EventKind): string {
  let rest = text.replace(STRIP, " ").replace(/\b(shoot|shooting|record|recording|filming|post|upload|publish)\b/gi, " ").replace(/\s+/g, " ").trim();
  if (!rest) return kind === "shoot" ? "Shoot" : kind === "post" ? "Post" : "Plan";
  rest = rest.charAt(0).toUpperCase() + rest.slice(1);
  return kind === "shoot" ? `Shoot: ${rest}` : rest;
}

const EDIT_RE = /\b(move|shift|reschedule|postpone|prepone)\b/i;
const CANCEL_RE = /\b(cancel|delete|remove|hata(?:o|do)?|cancel\s+kar)\b/i;

/** The planned thing a phrase points at: by its day, its kind of thing and any words of its title. */
function findEvent(phrase: string, items: CalItem[], now: Date): CalItem[] {
  const day = parseDay(phrase, now);
  const kind = kindOf(phrase);
  const words = phrase.toLowerCase().replace(STRIP, " ").replace(/\b(move|shift|reschedule|postpone|prepone|cancel|delete|remove|reel|post|shoot|story|stories)\b/g, " ").split(/\s+/).filter((w) => w.length > 2 || /^#\d+$/.test(w));
  const mine = items.filter((i) => i.source === "event" && i.event);
  let found = mine.filter((i) => (!day || i.day === day) && (kind === "other" || i.kind === kind || (kind === "post" && i.kind === "post")));
  // Each word of the title narrows the match, as long as something is left.
  for (const w of words) {
    const next = found.filter((i) => i.title.toLowerCase().includes(w));
    if (next.length > 0) found = next;
  }
  return found;
}

export type CalendarParse = { ops: CalOp[]; clarify?: string };

/** Spoken or typed calendar words → what to add, move or cancel. Plain rules, so it works with no keys. */
export function parseCalendarSpeech(text: string, items: CalItem[], now = new Date()): CalendarParse {
  const said = text.trim();
  if (!said) return { ops: [] };

  const cancel = CANCEL_RE.test(said);
  if (cancel) {
    const hits = findEvent(said, items, now);
    if (hits.length === 0) return { ops: [], clarify: "I couldn't find that on your calendar." };
    if (hits.length > 1) return { ops: [], clarify: `Which one: ${hits.slice(0, 3).map((h) => `“${h.title}” on ${dayLong(h.day)}`).join(", or ")}?` };
    const h = hits[0];
    return { ops: [{ type: "delete", id: h.id, title: h.title, fields: h.event! }] };
  }

  if (EDIT_RE.test(said)) {
    const [left, right] = said.split(/\b(?:to|ko|pe|par)\b(?!.*\b(?:to|ko|pe|par)\b)/i);
    if (!right) return { ops: [], clarify: "Move it to when? Say the day and time." };
    const hits = findEvent(left, items, now);
    if (hits.length === 0) return { ops: [], clarify: "I couldn't find that on your calendar." };
    if (hits.length > 1) return { ops: [], clarify: `Which one: ${hits.slice(0, 3).map((h) => `“${h.title}” on ${dayLong(h.day)}`).join(", or ")}?` };
    const h = hits[0];
    const day = parseDay(right, now) ?? h.day;
    const time = parseTime(right) ?? h.time;
    return { ops: [{ type: "move", id: h.id, title: h.title, from: { day: h.day, time: h.time }, to: { day, time } }] };
  }

  const kind = kindOf(said);
  const format = formatOf(said);
  const time = parseTime(said);
  const defaultTime = kind === "shoot" ? "10:00" : kind === "post" ? "19:00" : null;
  const duration = kind === "shoot" ? 120 : null;
  const base = (day: string, title: string): CalOp => ({ type: "add", fields: { kind, title, day, time: time ?? defaultTime, durationMin: duration, format: kind === "post" ? format || "Reel" : "", location: "", note: "" } });

  // "four reels Tuesday and Friday evenings": the next few of those days, numbered.
  const days = [...new Set([...said.matchAll(WEEKDAY_RE)].map((m) => WEEKDAY_WORDS.find(([k]) => m[1].toLowerCase().startsWith(k))![1]))];
  const count = said.match(new RegExp(`\\b(\\d+|${Object.keys(NUM_WORDS).join("|")})\\s+(?:reels?|posts?|videos?|episodes?|stories|shoots?)\\b`, "i"));
  if (days.length >= 2 && count) {
    const n = Math.min(12, /\d/.test(count[1]) ? Number(count[1]) : NUM_WORDS[count[1].toLowerCase()]);
    const series = said.match(/\b([A-Za-z]+(?:\s+[A-Za-z]+)?)\s+series\b/i);
    const name = (series ? series[0].replace(/^(?:a|an|the)\s+/i, "") : titleFrom(said.replace(count[0], ""), kind)).trim();
    const out: CalOp[] = [];
    for (let d = plusDays(todayKey(now), 1), i = 1; out.length < n && i <= 120; d = plusDays(d, 1), i++) {
      if (days.includes(weekdayOf(d))) out.push(base(d, `${name.charAt(0).toUpperCase() + name.slice(1)} #${out.length + 1}`));
    }
    return { ops: out };
  }

  const day = parseDay(said, now);
  if (!day) return { ops: [], clarify: "Which day? Say it like “Thursday 7:30 pm Goa reel shoot”." };
  const fields = titleFrom(said, kind);
  return { ops: [base(day, fields)] };
}

const when = (day: string, time: string | null) => `${dayLong(day)}${time ? ` ${time}` : ""}`;

/** Plain-language lines for the confirm card. */
export function describeCalOps(ops: CalOp[]): string[] {
  return ops.map((o) => {
    if (o.type === "add") return `Add ${o.fields.kind === "shoot" ? "shoot" : o.fields.kind === "post" ? "post" : "plan"}: ${o.fields.title} · ${when(o.fields.day, o.fields.time)}`;
    if (o.type === "move") return `Move “${o.title}” from ${when(o.from.day, o.from.time)} to ${when(o.to.day, o.to.time)}`;
    return `Remove “${o.title}” (${when(o.fields.day, o.fields.time)})`;
  });
}

export const istKey = istKeyOf;
