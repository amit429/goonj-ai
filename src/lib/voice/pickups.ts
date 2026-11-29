/**
 * What Goonj notices while you talk: the chips under "Picking up" on the phone's voice screen,
 * and the words worth highlighting. Cheap, instant and on the device, so it can run on every
 * word as it arrives. It only previews; the real filing happens after you stop.
 */
export type Pickup = { kind: "calendar" | "deal" | "idea" | "todo"; text: string };
export type Piece = { text: string; hot?: boolean; struck?: boolean };

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_RE = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DAYS: Record<string, string> = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };
const DAY_RE = "(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?";
const ORD_WORDS: Record<string, number> = {
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14,
  fifteenth: 15, sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19, twentieth: 20, "twenty-first": 21, "twenty-second": 22, "twenty-third": 23, "twenty-fourth": 24,
  "twenty-fifth": 25, "twenty-sixth": 26, "twenty-seventh": 27, "twenty-eighth": 28, "twenty-ninth": 29, thirtieth: 30,
};
const ORD_RE = `(?:${Object.keys(ORD_WORDS).join("|")}|\\d{1,2}(?:st|nd|rd|th))`;
const COUNT_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, ek: 1, do: 2, teen: 3, char: 4, paanch: 5 };
const MONEY_RE = "(?:₹\\s?\\d[\\d,.]*\\s?(?:k|l|lakh|lac|cr)?|\\d[\\d,.]*\\s?(?:k|lakh|lac|thousand|hazaar)\\b)";

const dayOf = (s: string) => DAYS[s.slice(0, 3).toLowerCase()];
const ordinal = (s: string): number | null => {
  const w = s.toLowerCase();
  if (w in ORD_WORDS) return ORD_WORDS[w];
  const n = parseInt(w, 10);
  return n >= 1 && n <= 31 ? n : null;
};

export function pickups(text: string, now = new Date()): Pickup[] {
  const out: Pickup[] = [];

  const days = [...new Set([...text.matchAll(new RegExp(`\\b${DAY_RE}\\b`, "gi"))].map((m) => dayOf(m[0])).filter(Boolean))];
  const count = text.match(new RegExp(`\\b(\\d+|${Object.keys(COUNT_WORDS).join("|")})\\s+(?:reels?|posts?|videos?|episodes?|stories)\\b`, "i"));
  if (days.length || count) {
    const n = count ? (/\d/.test(count[1]) ? Number(count[1]) : COUNT_WORDS[count[1].toLowerCase()]) : null;
    out.push({ kind: "calendar", text: `${n ? `${n} post${n === 1 ? "" : "s"}` : "Posts"}${days.length ? ` · ${days.join(" & ")}` : ""}` });
  }

  const brand = text.match(/\b([A-Za-z]*[A-Z][A-Za-z]*)\s+(?:wala|wali|ka|ki|ke)?\s*(?:deal|offer|collab|payment|campaign)\b/);
  const money = text.match(new RegExp(MONEY_RE, "i"));
  if (brand || money) {
    // The last date named after "deadline" or "due" wins, so a correction ("fifteenth, no, eighteenth") counts.
    const due = [...text.matchAll(new RegExp(`(?:deadline|due|by)[^.]{0,24}?\\b(${ORD_RE})(?:\\s+(?:of\\s+)?(${MONTH_RE}))?`, "gi"))].pop()
      ?? [...text.matchAll(new RegExp(`\\b(${ORD_RE})\\b[^.]{0,12}\\b(?:deadline|due)\\b`, "gi"))].pop();
    let dueText = "";
    if (due) {
      const d = ordinal(due[1]);
      const mi = due[2] ? MONTHS.indexOf(due[2].slice(0, 3).toLowerCase()) : -1;
      // The month: said with the date, else the month named anywhere, else this month (or next, if that day has passed).
      const named = text.match(new RegExp(`\\b(${MONTH_RE})\\b`, "i"));
      const m = mi >= 0 ? mi : named ? MONTHS.indexOf(named[1].slice(0, 3).toLowerCase()) : d && d < now.getDate() ? (now.getMonth() + 1) % 12 : now.getMonth();
      if (d) dueText = ` · due ${d} ${MONTHS[m][0].toUpperCase()}${MONTHS[m].slice(1)}`;
    }
    out.push({ kind: "deal", text: `${brand ? brand[1] : "Deal"}${money && !brand ? ` · ${money[0].trim()}` : ""}${dueText}` });
  }

  const series = text.match(/\b(?:a|an|the)?\s*([A-Za-z]+(?:\s+[A-Za-z]+)?)\s+series\b/i);
  if (series) out.push({ kind: "idea", text: `${series[1].replace(/^(?:a|an|the)\s+/i, "").trim()} series` });

  const todo = text.match(/\b(?:remind me to|yaad dilana|don'?t forget to|call|email|mail)\s+([^.,]{3,28})/i);
  if (todo) out.push({ kind: "todo", text: todo[0].trim() });

  return out.slice(0, 5);
}

/** The text as pieces: words worth noticing are marked hot, and a spoken correction strikes the word it replaced. */
export function highlight(text: string): Piece[] {
  if (!text) return [];
  const hot = new RegExp(
    [
      `\\b[A-Za-z]*[A-Z][A-Za-z]*\\s+(?:wala|wali)\\s+deal\\b`,
      `\\b(?:a\\s+)?[A-Za-z]+\\s+series\\b`,
      `${MONEY_RE}`,
      `\\b${ORD_RE}\\b`,
      `\\b${DAY_RE}\\b`,
      `\\b${MONTH_RE}\\b`,
    ].join("|"),
    "gi",
  );
  // "fifteenth no, eighteenth": the first date is struck through.
  const struck = new RegExp(`\\b(${ORD_RE}|${DAY_RE})\\b(?=,?\\s*(?:no|nahi|nahin|sorry|matlab|i mean)\\b,?\\s*(?:${ORD_RE}|${DAY_RE})\\b)`, "gi");
  const marks: { from: number; to: number; kind: "hot" | "struck" }[] = [];
  for (const m of text.matchAll(struck)) marks.push({ from: m.index!, to: m.index! + m[0].length, kind: "struck" });
  for (const m of text.matchAll(hot)) {
    const from = m.index!, to = from + m[0].length;
    if (!marks.some((x) => from < x.to && to > x.from)) marks.push({ from, to, kind: "hot" });
  }
  marks.sort((a, b) => a.from - b.from);
  const pieces: Piece[] = [];
  let at = 0;
  for (const m of marks) {
    if (m.from > at) pieces.push({ text: text.slice(at, m.from) });
    pieces.push(m.kind === "struck" ? { text: text.slice(m.from, m.to), struck: true } : { text: text.slice(m.from, m.to), hot: true });
    at = m.to;
  }
  if (at < text.length) pieces.push({ text: text.slice(at) });
  return pieces;
}
