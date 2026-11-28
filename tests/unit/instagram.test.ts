import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { handleError, parseHandle } from "@/lib/instagram/handle";
import { baselineViews, featuresOf, hookTypeOf, istParts, lengthBucketOf } from "@/lib/insights/features";
import { samplePosts, sampleProfile, sampleSuggestions } from "@/server/instagram/sample-data";
import { mapHit, mapMedia, mapProfile } from "@/server/instagram/hiker";
import { mergePosts } from "@/server/instagram/sync";

describe("parseHandle", () => {
  it.each([
    ["kabir.onthego", "kabir.onthego"],
    ["@Kabir.OnTheGo", "kabir.onthego"],
    ["https://www.instagram.com/kabir.onthego/?hl=en", "kabir.onthego"],
    ["instagram.com/kabir.onthego", "kabir.onthego"],
    ["kabir dot onthego", "kabir.onthego"],
  ])("reads %s", (input, expected) => {
    expect(parseHandle(input)).toEqual({ ok: true, username: expected });
  });

  it("rejects links to posts", () => {
    expect(parseHandle("https://www.instagram.com/reel/C9xAbc/")).toEqual({ ok: false, reason: "post_link" });
  });

  it("suggests a fix for handles typed with spaces", () => {
    const parsed = parseHandle("kabir on the go");
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(handleError(parsed)).toBe("Handles can't have spaces. Did you mean @kabironthego?");
  });

  it("rejects empty input and impossible handles", () => {
    expect(parseHandle("   ")).toEqual({ ok: false, reason: "empty" });
    expect(parseHandle("a..b").ok).toBe(false);
  });
});

describe("post features", () => {
  it.each([
    ["₹5K Gokarna, all in 🏝️", "price"],
    ["Goa in ₹5,000: every rupee is a vote", "price"],
    ["Train hacks nobody tells you 🚆", "myth-buster"],
    ["3 mistakes on my first solo trip", "list"],
    ["Hostel food ranked, worst to best", "list"],
    ["POV: the bus driver is your guide", "pov"],
    ["Ever been to Hampi? 🪨", "question"],
    ["How to find cheap trains last minute", "how-to"],
    ["I tried 100 pushups a day for 30 days", "challenge"],
    ["Monsoon Malshej in 60 seconds", "statement"],
  ])("classifies the hook %s", (hook, type) => {
    expect(hookTypeOf(hook)).toBe(type);
  });

  it("buckets reel length", () => {
    expect([10, 20, 45, 61].map(lengthBucketOf)).toEqual(["<15s", "15-30s", "30-60s", "60s+"]);
  });

  it("reads weekday and hour in IST", () => {
    // 2026-11-26 15:30 UTC = Thursday 21:00 IST
    expect(istParts(new Date("2026-11-26T15:30:00Z"))).toEqual({ weekday: 4, hour: 21 });
  });
});

describe("sample data", () => {
  const now = new Date("2026-11-28T06:00:00Z");
  const posts = samplePosts("kabir.onthego", now);

  it("gives Kabir a realistic grid", () => {
    expect(sampleProfile("kabir.onthego")?.followers).toBe(48210);
    expect(posts.filter((p) => p.type === "reel")).toHaveLength(30);
    expect(posts.some((p) => p.type === "carousel")).toBe(true);
    expect(posts[0].takenAt.getTime()).toBeGreaterThan(posts[posts.length - 1].takenAt.getTime());
  });

  it("is shaped for the demo: usual views, evening wins, last reel flopped", () => {
    const baseline = baselineViews(posts)!;
    expect(Math.abs(baseline - 26600)).toBeLessThan(600);

    const reels = posts.filter((p) => p.type === "reel").map((p) => ({ ...p, f: featuresOf(p, baseline) }));
    const evening = reels.filter((r) => r.f.postedHour >= 20).map((r) => r.f.ratio!);
    const rest = reels.filter((r) => r.f.postedHour < 20).map((r) => r.f.ratio!);
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(avg(evening)).toBeGreaterThan(avg(rest) * 1.5);
    expect(reels[0].f.ratio).toBeLessThan(0.5);
  });

  it("is deterministic", () => {
    expect(samplePosts("fitwithaarav", now)).toEqual(samplePosts("fitwithaarav", now));
  });

  it("suggests creators that exist as sample accounts", () => {
    const suggestions = sampleSuggestions("kabir.onthego");
    expect(suggestions.length).toBeGreaterThanOrEqual(4);
    for (const s of suggestions) expect(sampleProfile(s.username)).not.toBeNull();
  });
});

describe("HikerAPI mapping", () => {
  it("maps a v1 user", () => {
    const profile = mapProfile({
      pk: "123",
      username: "Kabir.OnTheGo",
      full_name: "Kabir",
      follower_count: 48210,
      media_count: 312,
      is_private: false,
      account_type: 3,
      category_name: "Digital creator",
    });
    expect(profile).toMatchObject({ igUserId: "123", username: "kabir.onthego", followers: 48210, isBusiness: true });
  });

  it("maps a reel with licensed audio and a carousel", () => {
    const reel = mapMedia({
      pk: "9",
      id: "9_123",
      code: "C9x",
      taken_at_ts: 1795000000,
      media_type: 2,
      product_type: "clips",
      play_count: 64100,
      like_count: 5200,
      comment_count: 412,
      caption_text: "Goa in ₹5K",
      video_duration: 42.5,
      thumbnail_url: "https://cdn/x.jpg",
      clips_metadata: { music_info: { music_asset_info: { title: "Kesariya" } } },
    });
    expect(reel).toMatchObject({ type: "reel", views: 64100, audio: "licensed", audioName: "Kesariya", durationS: 42.5 });
    expect(reel.takenAt.toISOString()).toBe(new Date(1795000000 * 1000).toISOString());

    const carousel = mapMedia({ pk: "1", code: "Cab", taken_at: 1795000000, media_type: 8, like_count: 10, caption_text: "" });
    expect(carousel).toMatchObject({ type: "carousel", views: null, permalink: "https://www.instagram.com/p/Cab/" });
  });
});

describe("HikerAPI mapping on recorded responses", () => {
  // Real responses recorded from api.hikerapi.com (trimmed), so parsing is
  // checked on every run without spending API credits.
  const fixture = (name: string) => JSON.parse(readFileSync(`tests/fixtures/hiker/${name}`, "utf8"));

  it("maps a real profile", () => {
    expect(mapProfile(fixture("user-by-username.json"))).toMatchObject({
      username: "natgeotravel",
      isPrivate: false,
      isVerified: true,
    });
  });

  it("maps real reels with views, duration and audio", () => {
    const reels = fixture("user-clips-chunk.json")[0].map(mapMedia);
    expect(reels.length).toBeGreaterThan(0);
    for (const reel of reels) {
      expect(reel.type).toBe("reel");
      expect(reel.views).toBeGreaterThan(0);
      expect(reel.durationS).toBeGreaterThan(0);
      expect(reel.takenAt.getFullYear()).toBeGreaterThan(2020);
    }
  });

  it("maps the web-format grid, including prefixed fields and saves", () => {
    const grid = fixture("g2-user-medias.json").response.items.map(mapMedia);
    expect(grid.every((p: { takenAt: Date }) => p.takenAt.getFullYear() > 2020)).toBe(true);
    expect(new Set(grid.map((p: { type: string }) => p.type))).toEqual(new Set(["carousel", "photo", "reel"]));
    expect(grid.some((p: { saves: number | null }) => p.saves != null)).toBe(true);
  });

  it("merges reel and grid records of the same post", () => {
    const reels = fixture("user-clips-chunk.json")[0].map(mapMedia);
    const grid = fixture("g2-user-medias.json").response.items.map(mapMedia);
    const merged = mergePosts(reels, grid);
    expect(new Set(merged.map((p) => p.shortcode)).size).toBe(merged.length);
    expect(merged.some((p) => p.type === "reel" && p.views != null && p.saves != null)).toBe(true);
  });

  it("maps suggested creators without repeating the name as a label", () => {
    const hits = fixture("suggested-profiles.json").users.map(mapHit);
    expect(hits[0].username).toMatch(/^[a-z0-9._]+$/);
    expect(hits.every((h: { label: string | null; fullName: string | null }) => h.label !== h.fullName || h.label === null)).toBe(true);
  });
});
