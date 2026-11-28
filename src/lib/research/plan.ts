/**
 * Deciding what a spoken research question needs: the web, Instagram data, or
 * both. The no-key path and the safety net for the model's plan. Pure.
 */
import { z } from "zod";
import { NICHES } from "@/lib/onboarding/catalogue";
import { NICHE_SEEDS } from "@/lib/onboarding/niche-seeds";
import { type NichePlan, type Plan, SCAN_REQUESTS, SECTION_KINDS, type SectionKind } from "./types";

export const CITIES = ["pune", "delhi", "mumbai", "bangalore", "bengaluru", "hyderabad", "chennai", "kolkata", "jaipur", "goa", "ahmedabad", "lucknow", "chandigarh", "indore", "kochi", "surat", "nagpur", "bhopal", "patna", "ludhiana", "dehradun", "guwahati", "noida", "gurgaon", "gurugram"];

const WEB = /(kitna|kitne|how much).*(pay|dete|lete|charge|rate|earn|kamate)|\brates?\b|rate card|brand(s)?\b.*(pay|work|hire|deal|collab|sponsor)|algorithm|badla|badal|change[sd]?\b|update|policy|rules?\b|asci|guideline|\blaw\b|\btax\b|\bgst\b|news|event|festival|kaise (karte|kare)|how do (other )?creators|best months?|best time of year|season|\bcost\b|price of|grant|fund|course|competition|contest/i;
const IG = /top \d+|top (\w+ ){0,2}creators?|best (\w+ ){0,2}creators?|which creators|kaun se creators|viral|hooks?\b|formats?\b|hashtags?|audio|sounds?|reels? (jo|that|which)|what'?s working|kya chal|breakout|performing|kis niche|niches?\b/i;
const MINE = /\bmeri\b|\bmere\b|mujhse|mujhe|\bmy (page|reels?|account|niche|numbers)|compare|apne|apni/i;

const SHOW_WORDS: [SectionKind, RegExp][] = [
  ["creators", /creators?|accounts?|who|kaun|top \d+|influencers?/i],
  ["top_reels", /reels?\b|videos?|posts?|breakout|performing|chal raha|what'?s working/i],
  ["hooks", /hooks?|opening|first line|pehli line|shuruaat/i],
  ["formats", /formats?|length|long|short|style|kitne second|type of/i],
  ["hashtags", /hashtags?|tags?\b/i],
  ["audio", /audio|sound|music|song|gaana/i],
];

const num = (s: string, unit?: string) => {
  const n = parseFloat(s.replace(/,/g, ""));
  return Math.round(/k/i.test(unit ?? "") ? n * 1000 : /l|lakh/i.test(unit ?? "") ? n * 100_000 : n);
};

/** "20K se 200K", "20K–200K", "50K wale" → a follower range, or null. */
export function followerRange(text: string): { min: number; max: number } | null {
  const two = text.match(/(\d[\d,.]*)\s*(k|l|lakh)?\s*(?:se|to|[-–])\s*(\d[\d,.]*)\s*(k|l|lakh)\b/i);
  if (two) {
    const hi = num(two[3], two[4]);
    const lo = num(two[1], two[2] ?? two[4]);
    return lo < hi ? { min: lo, max: hi } : null;
  }
  const one = text.match(/(\d[\d,.]*)\s*(k|l|lakh)\s*(?:wale|followers?|ke aas ?paas|follower)/i);
  if (one) {
    const mid = num(one[1], one[2]);
    return { min: Math.round(mid * 0.5), max: Math.round(mid * 2) };
  }
  return null;
}

export const placeIn = (text: string): string | null => {
  const t = text.toLowerCase();
  const city = CITIES.find((c) => new RegExp(`\\b${c}\\b`).test(t));
  return city ? city.charAt(0).toUpperCase() + city.slice(1) : null;
};

/** The catalogue niche a question is about, else the creator's own main niche when they say "my niche". */
function nicheFor(text: string, own: string[]): { id: string | null; label: string } {
  const t = text.toLowerCase();
  const scored = NICHES.map((n) => ({ n, score: n.keywords.filter((k) => new RegExp(`(^|[^a-z])${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`).test(t)).length })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
  if (scored[0]) return { id: scored[0].n.id, label: scored[0].n.label };
  if (/\b(my|meri|mere|apne|apni) niche|\bmy (space|category)\b/.test(t) && own[0]) {
    const n = NICHES.find((x) => x.id === own[0]);
    if (n) return { id: n.id, label: n.label };
  }
  return { id: null, label: "" };
}

export type PlanContext = { niches: string[]; followers: number | null };

export function rulePlan(text: string, ctx: PlanContext): Plan {
  const said = text.replace(/\s+/g, " ").trim();
  const wantsIg = IG.test(said);
  const niche = nicheFor(said, ctx.niches);
  // When unsure, search the web. A "top creators" question with no niche (e.g. "top 5 creators in India") has no
  // global ranking on Instagram, so published lists from the web are combined with Instagram checks.
  const wantsWeb = WEB.test(said) || !wantsIg || (wantsIg && !niche.id && /india|overall|all niches|desh/i.test(said));
  const place = placeIn(said);
  const range = followerRange(said);

  let nichePlan: NichePlan | null = null;
  if (wantsIg) {
    const seed = niche.id ? NICHE_SEEDS[niche.id] : null;
    const base = niche.label || said.split(" ").slice(0, 3).join(" ");
    const show = SHOW_WORDS.filter(([, re]) => re.test(said)).map(([k]) => k);
    nichePlan = {
      label: `${place ? `${place} ` : ""}${base}${/creators?/i.test(base) ? "" : " creators"}`.replace(/\s+/g, " ").trim(),
      keyword: `${place ? `${place.toLowerCase()} ` : ""}${seed?.keywords[0] ?? base.toLowerCase()}`.trim(),
      hashtag: (`${place ? place.toLowerCase() : ""}${seed?.hashtags[0] ?? base.toLowerCase().replace(/[^a-z0-9]/g, "")}`).slice(0, 40),
      place,
      minFollowers: range?.min ?? null,
      maxFollowers: range?.max ?? null,
      // Top creators and what they post is the sensible default for any niche question.
      show: show.length ? (SECTION_KINDS.filter((k) => show.includes(k)) as SectionKind[]) : ["creators", "top_reels", "hooks"],
    };
  }
  const title = said.length > 90 ? `${said.slice(0, 87).trim()}…` : said;
  return {
    title: title.charAt(0).toUpperCase() + title.slice(1),
    web: wantsWeb ? { query: `${said} (India, ${new Date().getFullYear()})` } : null,
    niche: nichePlan,
    compareWithMine: MINE.test(said) && !!nichePlan,
    clarify: null,
    by: "rules",
  };
}

/** What the model may return; code fixes up anything unusual afterwards. */
export const planSchema = z.object({
  title: z.string().describe("The question made clear, at most 90 characters, in the creator's language"),
  web: z.object({ query: z.string().describe("A self-contained question for a web search, in English with an India context") }).nullable().describe("Needed for rates, brand deals, rules, platform changes, events, local trends, how others do something. Null if Instagram data alone answers it."),
  niche: z
    .object({
      label: z.string().describe("e.g. 'Pune food creators'"),
      keyword: z.string().describe("A short Instagram search phrase for this niche, lowercase"),
      hashtag: z.string().describe("One relevant hashtag without the #, lowercase, no spaces"),
      place: z.string().nullable(),
      minFollowers: z.number().nullable(),
      maxFollowers: z.number().nullable(),
      show: z.array(z.enum(SECTION_KINDS)).describe("Which results to show: creators, top_reels, hooks, formats, hashtags, audio"),
    })
    .nullable()
    .describe("Needed for top creators, what reels perform, viral hooks, formats, hashtags or audio in a niche. Null if the web alone answers it."),
  compareWithMine: z.boolean().describe("True when they want it compared with their own page"),
  clarify: z.string().nullable().describe("Only if the question is too vague to act on: one short question. Otherwise null."),
});

/** Cleans a model plan: valid sections only, sane follower range, never an empty plan. */
export function normalisePlan(raw: z.infer<typeof planSchema>, fallback: Plan): Plan {
  const niche = raw.niche && (raw.niche.keyword.trim() || raw.niche.hashtag.trim())
    ? {
        label: raw.niche.label.trim().slice(0, 60) || fallback.niche?.label || "Creators",
        keyword: raw.niche.keyword.trim().toLowerCase().slice(0, 60),
        hashtag: raw.niche.hashtag.replace(/[^a-z0-9_]/gi, "").toLowerCase().slice(0, 40) || fallback.niche?.hashtag || "",
        place: raw.niche.place?.trim() || null,
        minFollowers: raw.niche.minFollowers && raw.niche.minFollowers > 0 ? Math.round(raw.niche.minFollowers) : null,
        maxFollowers: raw.niche.maxFollowers && raw.niche.maxFollowers > 0 ? Math.round(raw.niche.maxFollowers) : null,
        show: raw.niche.show.length ? [...new Set(raw.niche.show.filter((k) => k !== "mine"))] : (["creators", "top_reels", "hooks"] as SectionKind[]),
      }
    : null;
  const web = raw.web?.query.trim() ? { query: raw.web.query.trim().slice(0, 300) } : null;
  if (!web && !niche) return { ...fallback, by: "gemini" };
  if (niche && niche.minFollowers && niche.maxFollowers && niche.minFollowers >= niche.maxFollowers) niche.minFollowers = null;
  return { title: raw.title.trim().slice(0, 100) || fallback.title, web, niche, compareWithMine: raw.compareWithMine && !!niche, clarify: raw.clarify?.trim() || null, by: "gemini" };
}

/** HikerAPI requests the plan needs: nothing for the web, a niche scan unless it is already cached. */
export const planCost = (plan: Plan, scanCached: boolean) => (plan.niche && !scanCached ? SCAN_REQUESTS : 0);
