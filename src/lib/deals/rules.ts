/**
 * Reading what was said about deals with plain rules: the no-key path, and the
 * safety net when the model fails. It understands the everyday phrases
 * ("Zostel ne 45K pe haan bola, draft 16 Dec", "boAt ka payment aa gaya") and
 * says so when it can't tell, rather than guessing. Pure.
 */
import { matchBrand } from "./resolve";
import { parseDay, parseMoney, parseMoneyRange } from "./money";
import { type DealRef, type PaymentKind, type RawOp, type Step, newRawOp } from "./types";

const NOT_BRANDS = new Set(["aaj", "kal", "parso", "mera", "meri", "mere", "phir", "aur", "ab", "okay", "ok", "so", "the", "i", "main", "maine", "hum", "ek", "do", "teen", "is", "us", "yeh", "ye", "woh", "wo", "agle", "pichle", "december", "november", "january", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]);

const BRAND_BEFORE = /\b([A-Z][A-Za-z0-9&.'-]{1,20}(?:\s[A-Z][A-Za-z0-9&.'-]{1,20})?)\s+(?:ne|ka|ki|ke|se|wale|wala|wali|ko|mein|me|ne\b)/;

function brandIn(clause: string, deals: DealRef[]): string | null {
  const low = clause.toLowerCase();
  const known = [...deals].sort((a, b) => b.brand.length - a.brand.length).find((d) => d.brandKey.length >= 3 && low.replace(/[^a-z0-9 ]/g, "").includes(d.brand.toLowerCase().replace(/[^a-z0-9 ]/g, "")));
  if (known) return known.brand;
  const m = clause.match(BRAND_BEFORE);
  if (m) {
    const name = m[1].trim();
    if (!NOT_BRANDS.has(name.toLowerCase())) return name;
  }
  return null;
}

const SCOPE = /(\d+|ek|do|teen|one|two|three)\s*(reels?|stories|story|posts?|carousels?|videos?|shorts?)/gi;
const NUM_WORDS: Record<string, string> = { ek: "1", one: "1", do: "2", two: "2", teen: "3", three: "3" };
function scopeIn(clause: string): string | null {
  const parts = [...clause.matchAll(SCOPE)].map((m) => {
    const n = NUM_WORDS[m[1].toLowerCase()] ?? m[1];
    const noun = m[2].toLowerCase();
    const one = n === "1";
    const word = noun.startsWith("stor") ? (one ? "story" : "stories") : noun.replace(/s$/, "") + (one ? "" : "s");
    return `${n} ${word}`;
  });
  return parts.length ? parts.join(" + ") : null;
}

const LOST = /mana kar|reject|nahi (hua|karna|ho paya)|cancel|pass kar|not interested|ghost|drop kar|decline|nahi chahiye/i;
const PAY_WORD = /payment|paisa|paise|advance|balance|amount|transfer|rupay/i;
const PAY_DONE = /aa gaya|aa gayi|aagaya|mil gaya|mil gayi|received|credit|ho gaya|bhej diya|aaya/i;
const INVOICE = /invoice/i;
const CONFIRM = /haan (bola|kar|ki|boli)|confirm|final|pakki|agree|lock|ok bola|approved the deal|deal ho gayi/i;
const DRAFT = /draft (bhej|submit|sent|ready|de diya|bhejna|bheja)/i;
const LIVE = /live ho|post kar diya|posted|published|upload kar diya|go live/i;
const PAID = /fully paid|poora payment|sab payment|saara payment|full payment/i;
const TALKS = /baat chal|negotiat|counter|bargain|rate bata|thoda zyada|kam kar/i;
const OFFER = /offer|approach|dm (kiya|aaya)|reach(ed)? out|contact kiya|inbound|aaya hai|bheja hai|email aaya/i;
const MILESTONE_DONE = /(script|draft|reel|stor(y|ies)|invoice|shoot|edit)[^,.]*(approve|ho gaya|done|complete|submit|bhej diya)/i;
const QUESTION = /\?\s*$|kaunse|kaun sa|kaun si|kitne|kitna|batao|dikhao|pending hain|baaki hai|show me|which|how many|kab tak|kya due/i;
const NEXT = /\b(draft|reply|call|follow ?up|shoot|invoice|meeting|send|bhejna|deadline|due)\b/i;

function kindOf(clause: string): PaymentKind | null {
  return /advance|token/i.test(clause) ? "advance" : /balance|baaki|remaining/i.test(clause) ? "balance" : /full|poora|saara/i.test(clause) ? "full" : null;
}

export function ruleOps(text: string, deals: DealRef[], now = new Date(), openBrand: string | null = null): RawOp[] {
  const out: RawOp[] = [];
  const clauses = text.split(/[,;.\n]+|\s+(?:aur|phir|and then)\s+/i).map((c) => c.trim()).filter((c) => c.length > 1);
  // Something said with no brand is about the deal that is open, if one is.
  let sticky: string | null = openBrand;

  for (const c of clauses) {
    const brand = brandIn(c, deals) ?? sticky;
    if (brandIn(c, deals)) sticky = brandIn(c, deals);
    const day = parseDay(c, now);
    const range = parseMoneyRange(c);

    if (QUESTION.test(c) && !PAY_DONE.test(c) && !CONFIRM.test(c)) { out.push(newRawOp({ type: "question", question: c })); continue; }
    if (!brand) continue;
    const exists = matchBrand(deals, brand).length > 0;
    const base = { brand };

    if (LOST.test(c)) { out.push(newRawOp({ ...base, type: "lost", text: c.length < 120 ? c : null })); continue; }
    if (INVOICE.test(c)) { out.push(newRawOp({ ...base, type: "payment", payStatus: "invoiced", payKind: kindOf(c), amount: range?.low ?? null, dueOn: day })); continue; }
    if (PAY_WORD.test(c) && PAY_DONE.test(c)) { out.push(newRawOp({ ...base, type: "payment", payStatus: "received", payKind: kindOf(c), amount: range?.low ?? null, onDate: null })); continue; }
    if (MILESTONE_DONE.test(c) && exists) {
      const what = c.match(/(script|draft|reel|stor(?:y|ies)|invoice|shoot|edit)/i)?.[1] ?? "step";
      out.push(newRawOp({ ...base, type: "milestone", milestoneAction: "done", milestone: `${what.charAt(0).toUpperCase()}${what.slice(1)} approved or done` }));
      continue;
    }

    // A deal change: stage, money, scope, next action, any of them.
    const fields: RawOp["fields"] = {};
    let step: Step | null = null;
    if (PAID.test(c)) step = "paid";
    else if (LIVE.test(c)) step = "live";
    else if (DRAFT.test(c)) step = "draft";
    else if (CONFIRM.test(c)) step = "confirmed";
    else if (TALKS.test(c)) step = "talks";
    else if (OFFER.test(c) && !exists) step = "lead";
    if (step) fields.step = step;
    if (range) { fields.feeInr = range.low; if (range.high) fields.feeMaxInr = range.high; }
    const scope = scopeIn(c);
    if (scope) fields.scope = scope;
    if (/inbound|unhone (dm|contact) kiya|ne offer kiya|aaya hai/i.test(c)) fields.source = "inbound";
    if (NEXT.test(c) && day) { fields.nextAction = c.match(NEXT)![1].toLowerCase(); fields.nextActionOn = day; }
    if (/usage/i.test(c)) fields.usageRights = c.replace(/^.*usage( rights)?\s*/i, "").slice(0, 120) || null;
    if (/exclusiv/i.test(c)) fields.exclusivity = c.replace(/^.*exclusiv\w*\s*/i, "").slice(0, 120) || null;

    if (Object.keys(fields).length === 0) continue;
    // Clauses about the same brand's deal, one after another, are one change: "60K offer kiya, 1 reel 2 stories".
    const last = out[out.length - 1];
    if (last && last.type === "deal" && last.brand && brandKeyMatches(last.brand, brand)) last.fields = { ...last.fields, ...fields };
    else out.push(newRawOp({ ...base, type: "deal", create: !exists, fields }));
  }
  return out;
}

const brandKeyMatches = (a: string, b: string) => a.toLowerCase().replace(/[^a-z0-9]/g, "") === b.toLowerCase().replace(/[^a-z0-9]/g, "");

export { parseMoney };
