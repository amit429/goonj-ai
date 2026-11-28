/**
 * What a creator says on a report page: switch tab, add a point, or one of
 * the actions ("iska script likh ke do", "uske last 12 reels analyse karo").
 * Anything else is a question about the report.
 */
import { parsePointsRules, type PointId } from "./points";
import { REPORT_TABS, type ReportTab } from "./types";

export type ReportCommand =
  | { kind: "tab"; tab: ReportTab }
  | { kind: "add_points"; points: PointId[] }
  | { kind: "script" }
  | { kind: "hook_style" }
  | { kind: "profile" }
  | { kind: "track" }
  | { kind: "save" }
  | { kind: "ideas" }
  | { kind: "ask"; text: string };

const TAB_WORDS: [ReportTab, RegExp][] = [
  ["compare", /compare|tulna|meri reels? se|mere se|with me/],
  ["comments", /comments?|reaction/],
  ["hook", /hook|script|transcript|kya bola|structure|how.*made|kaise bana/],
  ["metrics", /metrics?|numbers?|aankde|stats?/],
  ["summary", /summary|short answer|saar|overview/],
];

export function parseReportCommand(text: string): ReportCommand {
  const t = text.toLowerCase().replace(/[“”"']/g, "").trim();

  if (/last \d+ reels?|uske (saare |sab )?reels?|profile (ko )?analy[sz]e|creator (ko )?analy[sz]e|uski (poori )?profile|more from (him|her|them)/.test(t)) return { kind: "profile" };
  if (/(meri|mere|my) style/.test(t) && /hook/.test(t)) return { kind: "hook_style" };
  if (/script/.test(t) && /(likh|likho|banao|bana|write|de do|do\b|chahiye)/.test(t)) return { kind: "script" };
  if (/\bideas?\b/.test(t) && /(bana|banao|do\b|de do|for me|chahiye|nikalo|turn)/.test(t)) return { kind: "ideas" };
  if (/\btrack\b/.test(t)) return { kind: "track" };
  if (/save (the |this )?(report|karo)|report save|save kar do/.test(t)) return { kind: "save" };

  const wantsTab = /(dikhao|dikha|kholo|show|open|jao|dekho|dekhna|switch)/.test(t);
  const points = parsePointsRules(t);
  if (/\b(bhi|add|jodo|include|also)\b/.test(t) && points.length) return { kind: "add_points", points };
  if (wantsTab || t.split(/\s+/).length <= 3) {
    const tab = TAB_WORDS.find(([, re]) => re.test(t))?.[0];
    if (tab) return { kind: "tab", tab };
  }
  return { kind: "ask", text };
}

export const isTab = (v: string | undefined): v is ReportTab => !!v && (REPORT_TABS as readonly string[]).includes(v);
