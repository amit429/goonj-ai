import { z } from "zod";
import { postQuerySchema, type PostQuery } from "@/lib/insights/query";

/**
 * What Goonj decided to do with one input. Produced by the Gemini router
 * when a key is set, or by the rule router (rules.ts) without one.
 */

export const PRESETS = ["explain_last", "best_time", "best_format", "competitors"] as const;
export type Preset = (typeof PRESETS)[number];

/** Asks that belong to flows still being built; answered honestly, not guessed. */
export const NOT_YET_AREAS = ["ideas", "writing", "niche", "web_research", "deals", "calendar"] as const;
export type NotYetArea = (typeof NOT_YET_AREAS)[number];

export const NOT_YET_COPY: Record<NotYetArea, { label: string; line: string }> = {
  ideas: { label: "Ideas", line: "Building ideas from what you say is coming next." },
  writing: { label: "Writing", line: "Scripts, hooks and captions are coming next." },
  niche: { label: "Niche research", line: "Top creators, viral hooks and formats in your niche are coming soon." },
  web_research: { label: "Web research", line: "Market research with sources is coming soon." },
  deals: { label: "Brand deals", line: "Logging brand deals by voice is coming soon." },
  calendar: { label: "Calendar", line: "Blocking posting slots by voice is coming soon." },
};

export type AskPlan =
  | { kind: "query"; query: PostQuery; followUp: boolean }
  | { kind: "preset"; preset: Preset }
  | { kind: "track" }
  | { kind: "dump" }
  | { kind: "brainstorm" }
  | { kind: "confirm"; decision: "yes" | "no" }
  | { kind: "not_yet"; area: NotYetArea }
  | { kind: "clarify"; question: string }
  | { kind: "help" };

/** Flat schema for the model (easier for it than a union); converted with toPlan(). */
export const modelPlanSchema = z.object({
  intent: z
    .enum(["query", "preset", "track", "confirm", "dump", "brainstorm", "not_yet", "clarify", "help"])
    .describe(
      "query: a question about the creator's own posts with conditions. preset: a common question (see preset). track: they want the previous answer tracked over time. confirm: yes/no to a pending confirmation. dump: a long ramble (about a minute or more) with several ideas, plans and to-dos to sort out. brainstorm: thinking out loud about whether/what to make, wanting to talk an idea through ('soch raha hoon…', 'should I try…'). not_yet: ideas, scripts, niche/competitor research, web/market research, brand deals or calendar. clarify: too vague to act on. help: greeting or what can you do.",
    ),
  query: postQuerySchema.optional().describe("Required when intent is query"),
  followUp: z.boolean().optional().describe("True when this narrows or changes the previous question"),
  preset: z
    .enum(PRESETS)
    .optional()
    .describe("explain_last: why the latest reel did badly/well. best_time: when to post. best_format: which format/length works. competitors: what tracked competitors posted recently."),
  decision: z.enum(["yes", "no"]).optional(),
  area: z.enum(NOT_YET_AREAS).optional(),
  question: z.string().optional().describe("One short clarifying question, in the user's language"),
});

export type ModelPlan = z.infer<typeof modelPlanSchema>;

export function toPlan(m: ModelPlan): AskPlan {
  switch (m.intent) {
    case "query":
      return m.query ? { kind: "query", query: m.query, followUp: Boolean(m.followUp) } : { kind: "help" };
    case "preset":
      return m.preset ? { kind: "preset", preset: m.preset } : { kind: "help" };
    case "track":
      return { kind: "track" };
    case "dump":
      return { kind: "dump" };
    case "brainstorm":
      return { kind: "brainstorm" };
    case "confirm":
      return { kind: "confirm", decision: m.decision ?? "yes" };
    case "not_yet":
      return { kind: "not_yet", area: m.area ?? "ideas" };
    case "clarify":
      return { kind: "clarify", question: m.question ?? "Could you say that a little differently?" };
    default:
      return { kind: "help" };
  }
}

/** Which Ask tab the user was on when they spoke. */
export type AskMode = "ask" | "dump" | "brainstorm";

/** A ramble this long is a brain dump, whatever words it happens to contain. */
export const DUMP_MIN_WORDS = 60;

/**
 * Final say on routing, after the router has planned. The tab you are on is
 * a promise about what you're doing: on Brain dumps or Brainstorms, a new
 * thread is that kind of thread. Confirmations (yes/no) are never overridden.
 * Independently, a long ramble is never answered with "coming soon" or a
 * clarifying question; it's sorted as a brain dump.
 */
export function applyMode(plan: AskPlan, opts: { mode?: AskMode; isNewThread: boolean; text: string }): AskPlan {
  if (plan.kind === "confirm") return plan;
  if (opts.isNewThread && (opts.mode === "dump" || opts.mode === "brainstorm")) return { kind: opts.mode };
  const words = opts.text.trim().split(/\s+/).length;
  if (words >= DUMP_MIN_WORDS && (plan.kind === "not_yet" || plan.kind === "clarify" || plan.kind === "help")) return { kind: "dump" };
  return plan;
}
