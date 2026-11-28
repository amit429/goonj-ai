import { describe, expect, it } from "vitest";
import { planWithRules } from "@/lib/ask/rules";
import { baselineViews, featuresOf } from "@/lib/insights/features";
import { bestFormat, bestPostingTime, competitorTopPosts, explainLastReel } from "@/lib/insights/presets";
import { languageOf, runQuery, understoodChips, type PostQuery, type QueryPost } from "@/lib/insights/query";
import { samplePosts } from "@/server/instagram/sample-data";

const now = new Date("2026-11-28T08:00:00Z");
const ctx = { previousQuery: null, hasPendingAction: false, now };

function postsFor(username: string): QueryPost[] {
  const raw = samplePosts(username, now);
  const baseline = baselineViews(raw);
  return raw.map((p, i) => ({ id: `${username}-${i}`, ...p, ...featuresOf(p, baseline) }));
}

describe("rule router: the design doc's questions", () => {
  it("October reels after 8 pm vs the rest", () => {
    const plan = planWithRules("October ke reels jo raat 8 baje ke baad post hue, unke views baaki reels se compare karo", ctx);
    expect(plan).toMatchObject({
      kind: "query",
      query: {
        dateRange: { from: "2026-10-01", to: "2026-10-31" },
        filters: { type: ["reel"], postedHour: { from: 20, to: 24 } },
        compareTo: "rest",
      },
    });
  });

  it("carousels vs reels, last 60 days, engagement", () => {
    const plan = planWithRules("Carousels vs reels, last 60 days, engagement", ctx);
    expect(plan).toMatchObject({ kind: "query", query: { dateRange: { lastDays: 60 }, groupBy: "type" } });
    if (plan.kind === "query") expect(plan.query.metrics).toContain("engagementRate");
  });

  it("top 10 reels with trending audio", () => {
    const plan = planWithRules("Mere top 10 reels jinme trending audio tha", ctx);
    expect(plan).toMatchObject({ kind: "query", query: { limit: 10, filters: { audio: "licensed", type: ["reel"] } } });
  });

  it("which hook type worked best this month", () => {
    const plan = planWithRules("Is mahine kaunsa hook type sabse accha chala?", ctx);
    expect(plan).toMatchObject({ kind: "query", query: { groupBy: "hookType", dateRange: { from: "2026-11-01" } } });
  });

  it("presets", () => {
    expect(planWithRules("Meri last reel kyun nahi chali?", ctx)).toEqual({ kind: "preset", preset: "explain_last" });
    expect(planWithRules("Kab post karun?", ctx)).toEqual({ kind: "preset", preset: "best_time" });
    expect(planWithRules("Kaunsa format chal raha hai?", ctx)).toEqual({ kind: "preset", preset: "best_format" });
    expect(planWithRules("Competitors is hafte kya post kar rahe hain?", ctx)).toEqual({ kind: "preset", preset: "competitors" });
  });

  it("follow-ups narrow the previous question", () => {
    const first = planWithRules("October ke reels jo raat 8 baje ke baad post hue, baaki se compare karo", ctx);
    if (first.kind !== "query") throw new Error("expected a query");
    const plan = planWithRules("aur sirf Hindi wale?", { ...ctx, previousQuery: first.query });
    expect(plan).toMatchObject({
      kind: "query",
      followUp: true,
      query: { compareTo: "rest", filters: { postedHour: { from: 20, to: 24 }, language: "hindi" } },
    });
  });

  it("tracking needs a previous answer, then goes through confirmation", () => {
    expect(planWithRules("Ye comparison har hafte track karo", ctx).kind).toBe("clarify");
    const prev: PostQuery = { account: "me", metrics: ["count", "medianViews"], compareTo: "rest" };
    expect(planWithRules("Ye comparison har hafte track karo", { ...ctx, previousQuery: prev })).toEqual({ kind: "track" });
    expect(planWithRules("haan", { ...ctx, hasPendingAction: true })).toEqual({ kind: "confirm", decision: "yes" });
    expect(planWithRules("nahi rehne do", { ...ctx, hasPendingAction: true })).toEqual({ kind: "confirm", decision: "no" });
  });

  it("is honest about flows that aren't built yet", () => {
    expect(planWithRules("Number two ka 30 second script, Hinglish mein", ctx)).toMatchObject({ kind: "not_yet", area: "writing" });
    expect(planWithRules("Fitness mein top 10 creators aur unke viral hooks batao", ctx)).toMatchObject({ kind: "not_yet", area: "niche" });
    expect(planWithRules("50K wale fitness creator ko brands kitna dete hain?", ctx)).toMatchObject({ kind: "not_yet", area: "web_research" });
  });
});

describe("query engine", () => {
  const posts = postsFor("kabir.onthego");

  it("compares reels after 8 pm with the rest, in code", () => {
    const query: PostQuery = {
      account: "me",
      dateRange: { lastDays: 90 },
      filters: { type: ["reel"], postedHour: { from: 20, to: 24 } },
      metrics: ["count", "medianViews"],
      compareTo: "rest",
    };
    const result = runQuery(posts, query, now);
    const [after, rest] = result.groups;
    expect(after.count + rest.count).toBe(posts.filter((p) => p.type === "reel").length);
    expect(result.comparison?.ratio).toBeGreaterThan(1.5);
    expect(after.postIds).toHaveLength(after.count);
    expect(understoodChips(query, now)).toEqual(["Analytics", "Last 90 days", "Reels", "After 8 pm vs rest", "Median views"]);
  });

  it("groups by hook type, best first, and labels small samples", () => {
    const result = runQuery(posts, { account: "me", groupBy: "hookType", metrics: ["count", "medianRatio"] }, now);
    const ratios = result.groups.map((g) => g.medianRatio ?? -1);
    expect(ratios).toEqual([...ratios].sort((a, b) => b - a));
    expect(result.groups.some((g) => g.smallSample)).toBe(true);
    expect(result.warnings.join(" ")).toMatch(/Small sample/);
  });

  it("returns nothing honestly when no post matches", () => {
    const result = runQuery(posts, { account: "me", filters: { views: { gte: 10_000_000 } }, metrics: ["count", "medianViews"] }, now);
    expect(result.matched).toHaveLength(0);
    expect(result.warnings[0]).toMatch(/No posts match/);
  });

  it("detects caption language", () => {
    expect(languageOf("Kya Goa sach mein mehenga hai? 🤔")).toBe("hinglish");
    expect(languageOf("गोवा का सबसे सस्ता होस्टल")).toBe("hindi");
    expect(languageOf("Top 5 hostels in India under ₹500")).toBe("english");
  });
});

describe("presets", () => {
  const posts = postsFor("kabir.onthego");

  it("explains why the last reel flopped, with numbers and posts", () => {
    const result = explainLastReel(posts, 26600)!;
    expect(result.flopped).toBe(true);
    expect(result.target.caption).toMatch(/Is Lonavala overrated/);
    expect(result.reasons.length).toBeGreaterThan(0);
    expect(result.reasons.length).toBeLessThanOrEqual(2);
    for (const r of result.reasons) {
      expect(r.effect).toBeLessThanOrEqual(-0.3);
      expect(r.detail).toMatch(/\d/);
      expect(r.postIds.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("finds the best posting slots and formats", () => {
    const { slots } = bestPostingTime(posts);
    expect(slots[0].label).toMatch(/pm/);
    const { formats } = bestFormat(posts, 48210);
    expect(formats.map((f) => f.label)).toContain("Reels");
  });

  it("ranks competitors by their own usual", () => {
    const picks = competitorTopPosts(
      ["tripwithriya", "punewanderer"].map((u) => ({ username: u, posts: postsFor(u) })),
      30,
      now,
    );
    expect(picks.length).toBeGreaterThan(0);
    expect(picks[0].ratio).toBeGreaterThanOrEqual(picks.at(-1)!.ratio);
  });
});

describe("brain dumps and brainstorms", () => {
  it("routes rambles to a dump and 'soch raha hoon' to a brainstorm", () => {
    expect(planWithRules("Okay random thoughts for December content", ctx)).toEqual({ kind: "dump" });
    expect(planWithRules("Agle mahine budget travel pe focus karna hai " + "aur kuch bhi ".repeat(20), ctx)).toEqual({ kind: "dump" });
    expect(planWithRules("Soch raha hoon travel ke saath thoda finance content bhi try karun", ctx)).toEqual({ kind: "brainstorm" });
    expect(planWithRules("Should I try a weekly series?", ctx)).toEqual({ kind: "brainstorm" });
  });

  it("sorts a dump into ideas, plans, to-dos, questions and research without a key", async () => {
    const { sortWithRules } = await import("@/server/ask/dump");
    const out = sortWithRules(
      "Agle mahine budget travel pe focus karna hai. Goa under 5K wala idea ek series bana sakte hain. Har Monday Wednesday Friday raat 8:30 pe reel post karunga. Zostel ko reply karna hai is hafte. Mujhe nahi pata ki series ko ek hi naam dena chahiye ya nahi. Aur check karna hai ki travel creators kya rate lete hain.",
      { pillars: ["Budget trips"] },
    );
    expect(out.ideas.length).toBe(2);
    expect(out.plans.length).toBe(1);
    expect(out.todos.map((t) => t.text).join(" ")).toMatch(/Zostel/);
    expect(out.questions.length).toBe(1);
    expect(out.research.length).toBe(1);
  });
});

describe("routing by tab and length", () => {
  const long = "Main ek nayi series soch raha hoon jisme main viral cheezein try karunga. ".repeat(10);
  it("a new thread on the Brain dumps or Brainstorms tab is that kind of thread", async () => {
    const { applyMode } = await import("@/lib/ask/plan");
    const misread = { kind: "not_yet", area: "ideas" } as const;
    expect(applyMode(misread, { mode: "dump", isNewThread: true, text: "kuch ideas" })).toEqual({ kind: "dump" });
    expect(applyMode(misread, { mode: "brainstorm", isNewThread: true, text: "kuch ideas" })).toEqual({ kind: "brainstorm" });
  });
  it("never overrides a yes/no, or a thread that already exists", async () => {
    const { applyMode } = await import("@/lib/ask/plan");
    expect(applyMode({ kind: "confirm", decision: "yes" }, { mode: "dump", isNewThread: true, text: "haan" })).toEqual({ kind: "confirm", decision: "yes" });
    expect(applyMode({ kind: "preset", preset: "best_time" }, { mode: "dump", isNewThread: false, text: "Kab post karun?" })).toEqual({ kind: "preset", preset: "best_time" });
  });
  it("a long ramble is a dump even when it mentions 'ideas'", async () => {
    const { applyMode } = await import("@/lib/ask/plan");
    expect(applyMode({ kind: "not_yet", area: "ideas" }, { isNewThread: true, text: long })).toEqual({ kind: "dump" });
    expect(applyMode({ kind: "clarify", question: "?" }, { isNewThread: true, text: long })).toEqual({ kind: "dump" });
    // …but a short question keeps its answer.
    expect(applyMode({ kind: "not_yet", area: "ideas" }, { isNewThread: true, text: "ideas bana do" })).toEqual({ kind: "not_yet", area: "ideas" });
  });
});
