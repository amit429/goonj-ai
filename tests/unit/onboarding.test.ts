import { describe, expect, it } from "vitest";
import { cleanTranscript } from "@/lib/voice/clean";
import { samplePosts } from "@/server/instagram/sample-data";
import { baselineViews, featuresOf } from "@/lib/insights/features";
import { basicRead, bestWindow } from "@/lib/insights/profile-stats";
import { countFilled, goalsWithRules, nichesWithRules } from "@/server/onboarding/speech";

describe("cleanTranscript (no-key mode)", () => {
  it("removes fillers and applies self-corrections", () => {
    const out = cleanTranscript("umm toh mere kaunse reels sabse zyada chale last month, matlab views mein, no no saves mein");
    expect(out.clean).not.toMatch(/umm|matlab/i);
    expect(out.clean).toContain("saves mein");
    expect(out.clean).not.toContain("views mein");
    expect(out.fillersRemoved).toBeGreaterThan(0);
    expect(out.corrections).toBe(1);
  });

  it("drops stutters", () => {
    expect(cleanTranscript("mere mere reels dikhao").clean).toBe("Mere reels dikhao");
  });
});

describe("goals from speech (rules)", () => {
  it("fills the design's example", () => {
    const goals = goalsWithRules(
      "I want to hit 100K by June, post 4 reels a week, and start doing paid collabs with travel and fintech brands. Mostly Hinglish.",
    );
    expect(goals).toMatchObject({
      followerGoal: "100K",
      cadence: "4–5 a week",
      languages: ["Hinglish"],
      brandCategories: ["Travel & OTA", "Fintech / BFSI"],
    });
    expect(goals.priorities).toEqual(expect.arrayContaining(["Grow followers", "Get brand deals"]));
    expect(countFilled(goals)).toBe(5);
  });
});

describe("niches from speech (rules)", () => {
  it("orders main, side and want-to-try", () => {
    const { niches } = nichesWithRules("mostly travel, some food, want to start finance");
    expect(niches).toEqual([
      { id: "travel", role: "main" },
      { id: "food", role: "side" },
      { id: "finance", role: "try" },
    ]);
  });
});

describe("first read", () => {
  const raw = samplePosts("kabir.onthego", new Date("2026-11-28T06:00:00Z"));
  const baseline = baselineViews(raw);
  const posts = raw.map((p, i) => ({ id: String(i), ...p, ...featuresOf(p, baseline) }));

  it("counts formats and ranks top reels by ratio", () => {
    const read = basicRead(posts);
    expect(read.reelsRead).toBe(30);
    expect(read.formats.reel + read.formats.carousel + read.formats.photo).toBeGreaterThanOrEqual(99);
    expect(read.topPosts).toHaveLength(5);
    expect(read.topPosts[0].ratio).toBeGreaterThanOrEqual(read.topPosts[4].ratio);
    expect(read.topPosts[0].title).toMatch(/Hostel food ranked/);
  });

  it("finds the evening posting window", () => {
    const window = bestWindow(posts);
    expect(window?.label).toMatch(/pm/);
    expect(window?.lift).toBeGreaterThan(1);
  });
});

describe("content pillars", () => {
  it("shortens long spoken pillars at a word boundary instead of rejecting them", async () => {
    const { cleanPillar, pillarsSchema, PILLAR_MAX_CHARS } = await import("@/lib/onboarding/schemas");
    const spoken =
      "I want to do a full series where I break down every single rupee I spend on budget trips across India.";
    const cleaned = cleanPillar(spoken);
    expect(cleaned.length).toBeLessThanOrEqual(PILLAR_MAX_CHARS);
    expect(spoken.startsWith(cleaned)).toBe(true);
    expect(cleaned).not.toMatch(/\s$/);

    const parsed = pillarsSchema.safeParse([{ label: spoken, selected: true }]);
    expect(parsed.success).toBe(true);
  });

  it("de-duplicates and caps lists", async () => {
    const { cleanPillarList, PILLARS_MAX } = await import("@/lib/onboarding/schemas");
    const list = cleanPillarList(["Hostel food", "hostel food.", ...Array.from({ length: 20 }, (_, i) => `Pillar ${i}`)]);
    expect(list.filter((p) => p.toLowerCase() === "hostel food")).toHaveLength(1);
    expect(list).toHaveLength(PILLARS_MAX);
  });
});
