import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { allocate, measureCreator, rankCreators } from "@/lib/niche/rank";
import { NICHE_SEEDS } from "@/lib/onboarding/niche-seeds";
import { NICHES } from "@/lib/onboarding/catalogue";
import { candidatesFromFeed, shortlist } from "@/server/instagram/hiker-niche";
import { SampleProvider } from "@/server/instagram/provider";

const fixture = (name: string) => JSON.parse(readFileSync(`tests/fixtures/hiker/${name}`, "utf8"));

describe("niche candidates from recorded HikerAPI search pages", () => {
  it("reads listed accounts and the owners of reels, with followers and views", () => {
    const found = candidatesFromFeed(fixture("topsearch-budget-travel.json"));
    expect(found.length).toBeGreaterThan(5);
    const riya = found.find((c) => c.username === "vishal__rana")!;
    expect(riya.followers).toBe(77498);
    expect(riya.bestViews).toBeGreaterThan(2_000_000);
    expect(found.every((c) => c.username === c.username.toLowerCase())).toBe(true);
  });

  it("reads hashtag reels the same way", () => {
    const found = candidatesFromFeed(fixture("g2-hashtag-medias.json"));
    expect(found.find((c) => c.username === "unseentrails__")).toMatchObject({ followers: 451119 });
  });

  it("shortlists public creators of a sensible size, best-performing first", () => {
    const found = [...candidatesFromFeed(fixture("topsearch-budget-travel.json")), ...candidatesFromFeed(fixture("g2-hashtag-medias.json"))];
    const list = shortlist(found, { minFollowers: 10_000, maxFollowers: 2_000_000, exclude: new Set(["vishal__rana"]), limit: 6 });
    expect(list.length).toBeGreaterThan(0);
    expect(list.some((c) => c.username === "vishal__rana")).toBe(false);
    expect(list.every((c) => (c.followers ?? 0) >= 10_000 && !c.isPrivate)).toBe(true);
    const views = list.map((c) => c.bestViews ?? 0);
    expect(views).toEqual([...views].sort((a, b) => b - a));
  });
});

describe("ranking creators", () => {
  const reel = (views: number) => ({ type: "reel" as const, views, likes: views * 0.05, comments: views * 0.005 }) as never;
  const who = (username: string) => ({ username, fullName: null, igUserId: "1", followers: 50_000, profilePicUrl: null });

  it("ranks by median views over the last 12 reels, not by a single viral hit", () => {
    const steady = measureCreator(who("steady"), Array.from({ length: 12 }, () => reel(50_000)), "travel")!;
    const lucky = measureCreator(who("lucky"), [reel(5_000_000), ...Array.from({ length: 11 }, () => reel(4_000))], "travel")!;
    expect(rankCreators([lucky, steady]).map((c) => c.username)).toEqual(["steady", "lucky"]);
    expect(lucky.breakouts).toBe(1);
    expect(steady.engagement).toBeCloseTo(0.055, 3);
  });

  it("doesn't judge a creator from too few reels", () => {
    expect(measureCreator(who("new"), Array.from({ length: 4 }, () => reel(10_000)), "travel")).toBeNull();
  });

  it("gives the main niche the most of the ten slots", () => {
    expect(allocate(["travel"])).toEqual([{ nicheId: "travel", limit: 10 }]);
    expect(allocate(["travel", "food"]).map((a) => a.limit)).toEqual([6, 4]);
    expect(allocate(["travel", "food", "finance", "tech"]).map((a) => a.limit)).toEqual([5, 3, 2]);
  });
});

describe("niche seeds and sample discovery", () => {
  it("every niche in the catalogue has India-focused search words", () => {
    for (const n of NICHES) {
      expect(NICHE_SEEDS[n.id], n.id).toBeDefined();
      expect(NICHE_SEEDS[n.id].keywords.length).toBeGreaterThan(0);
    }
  });

  it("the sample provider offers travel creators for the travel niche, not food ones", async () => {
    const found = await new SampleProvider().nicheCandidates(NICHE_SEEDS.travel, { limit: 30 });
    const names = found.map((c) => c.username);
    expect(names).toContain("tripwithriya");
    expect(names).not.toContain("dhabadiaries");
  });
});
