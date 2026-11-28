import { describe, expect, it } from "vitest";
import { buildCommentsRead, classifyMood, commentRequests, ruleLabel, ruleTheme } from "@/lib/linklab/comments";
import { borrowFromCompare, compareWithMine, perThousand, reelMetrics, type MyReel } from "@/lib/linklab/metrics";
import { DEFAULT_POINTS, parsePointsRules } from "@/lib/linklab/points";
import type { MediaSnap, UsualSnap } from "@/lib/linklab/types";
import { findLinkInText, parseInstagramLink } from "@/lib/linklab/url";
import { mediaIdFromShortcode, isUnsafeId } from "@/lib/instagram/ids";
import { mapComments, mapMediaDetail } from "@/server/instagram/hiker";
import { SampleProvider } from "@/server/instagram/provider";
import { sampleExampleLinks, sampleFindPost, sampleVideoFor } from "@/server/instagram/sample-data";

describe("Instagram links", () => {
  it("understands reel, post and tv links, with or without tracking junk", () => {
    expect(parseInstagramLink("https://www.instagram.com/reel/C9xT2kQ_AbC/?igsh=abc123")).toMatchObject({ ok: true, kind: "post", shortcode: "C9xT2kQ_AbC", username: null });
    expect(parseInstagramLink("instagram.com/p/CA2aJYrg6cZ/")).toMatchObject({ ok: true, kind: "post", shortcode: "CA2aJYrg6cZ" });
    expect(parseInstagramLink("https://www.instagram.com/tripwithriya/reel/C9xT2kQ_AbC/")).toMatchObject({ ok: true, kind: "post", shortcode: "C9xT2kQ_AbC", username: "tripwithriya" });
    expect(parseInstagramLink("https://instagram.com/reels/C9xT2kQ_AbC")).toMatchObject({ ok: true, kind: "post" });
  });
  it("understands profiles and bare handles", () => {
    expect(parseInstagramLink("https://www.instagram.com/tripwithriya/")).toMatchObject({ ok: true, kind: "profile", username: "tripwithriya" });
    expect(parseInstagramLink("@TripWithRiya")).toMatchObject({ ok: true, kind: "profile", username: "tripwithriya" });
    expect(parseInstagramLink("tripwithriya")).toMatchObject({ ok: true, kind: "profile", username: "tripwithriya" });
  });
  it("explains links it can't use instead of failing silently", () => {
    expect(parseInstagramLink("")).toMatchObject({ ok: false });
    expect(parseInstagramLink("https://www.youtube.com/watch?v=abc")).toMatchObject({ ok: false, error: expect.stringMatching(/Instagram links only/) });
    expect(parseInstagramLink("https://www.instagram.com/share/reel/BAbc123/")).toMatchObject({ ok: false, error: expect.stringMatching(/share link/) });
    expect(parseInstagramLink("https://www.instagram.com/stories/abc/123/")).toMatchObject({ ok: false, error: expect.stringMatching(/Stories/) });
    expect(parseInstagramLink("https://www.instagram.com/explore/")).toMatchObject({ ok: false });
  });
  it("finds a link inside spoken or pasted text", () => {
    expect(findLinkInText("analyse karo instagram.com/reel/C9xT2kQ_AbC/ ko")).toBe("instagram.com/reel/C9xT2kQ_AbC/");
    expect(findLinkInText("koi link nahi")).toBeNull();
  });
});

describe("points", () => {
  it("reads what the creator asked for, in Hinglish", () => {
    expect(parsePointsRules("hook kitni jaldi aaya, comments ka mood, aur meri reels se compare karo")).toEqual(["hook_timing", "comment_mood", "compare_mine"]);
    expect(parsePointsRules("audio aur hashtags dekho, kab post hua")).toEqual(["audio_trend", "caption_hashtags", "posting_time"]);
    expect(parsePointsRules("hello")).toEqual([]);
    expect(DEFAULT_POINTS.length).toBeGreaterThan(2);
  });
});

describe("reading comments", () => {
  it("labels mood the way a Hinglish reader would", () => {
    expect(classifyMood("500 mein possible nahi")).toBe("negative");
    expect(classifyMood("itinerary bhejo please")).toBe("question");
    expect(classifyMood("Amazing video ❤️")).toBe("positive");
    expect(classifyMood("First")).toBe("other");
    expect(classifyMood("kya ye fake hai?")).toBe("negative");
  });
  it("finds themes and counts them from the labels", () => {
    expect(ruleTheme("itinerary bhejo please")).toBe("Wants the details");
    expect(ruleTheme("@aman chal yaar")).toBe("Tagging friends");
    expect(ruleTheme("hostel ka naam?")).toBe("Asks about places or stays");
    const raw = [
      { user: "a", text: "itinerary bhejo please", likes: 9 },
      { user: "b", text: "itinerary dena bhai", likes: 30 },
      { user: "c", text: "@aman chal yaar", likes: 2 },
      { user: "d", text: "Amazing ❤️", likes: 1 },
    ];
    const read = buildCommentsRead(ruleLabel(raw).rows, 400, "rules");
    expect(read.read).toBe(4);
    expect(read.total).toBe(400);
    expect(read.mood.question).toBe(2);
    expect(read.themes[0]).toMatchObject({ label: "Wants the details", count: 2, example: "itinerary dena bhai" }); // most-liked example
    expect(read.asks[0].text).toBe("itinerary dena bhai");
  });
});

describe("what reading more comments costs", () => {
  it("counts only the new pages, since the ones already read are cached (15 comments per request)", () => {
    expect(commentRequests(30, 0)).toBe(2);
    expect(commentRequests(30, 30)).toBe(0);
    expect(commentRequests(100, 30)).toBe(5); // pages 3 to 7
    expect(commentRequests(300, 30)).toBe(18);
    expect(commentRequests(1300, 0)).toBe(87); // why reading everything on a 1.3K-comment reel isn't offered by default
  });
});

describe("a reel's numbers", () => {
  const media = { shortcode: "ABC12", takenAt: new Date(Date.now() - 10 * 86400_000).toISOString(), views: 1_240_000, likes: 86_000, comments: 2_140, saves: 40_000, shares: 9_000 } as MediaSnap;
  const usual: UsualSnap = { median: 300_000, reelsRead: 3, recent: [{ shortcode: "X1", views: 200_000 }, { shortcode: "ABC12", views: 1_240_000 }, { shortcode: "X2", views: 300_000 }, { shortcode: "X3", views: 2_000_000 }] as never, hookMix: [], postingWindow: null };
  it("computes ratio, rates and rank from the data, not the model", () => {
    const m = reelMetrics(media, usual, 100_000);
    expect(m.ratio).toBe(4.13);
    expect(m.commentsPer1k).toBe(1.7);
    expect(m.engagement).toBe(7.1);
    expect(m.rank).toEqual({ position: 2, of: 4 }); // one reel beat it, 3 others read
    expect(m.sharesPer1k).toBe(7.3);
    expect(perThousand(5, 0)).toBeNull();
  });
  it("compares with your reels and says which of yours it used", () => {
    const mine: MyReel[] = [1, 2, 3, 4].map((i) => ({ shortcode: `M${i}`, title: `Mine ${i}`, views: 40_000 * i, ratio: 1, durationS: 44, comments: 36 * i, hookType: "price", permalink: "", hookAtS: 2.6 }));
    const m = reelMetrics(media, usual, 100_000);
    const c = compareWithMine({ media: { ...media, hookType: "price", durationS: 38 }, metrics: m, hookAtS: 0.8, hookLabel: "Price first", mine, yourWindow: "Fri evening", theirWindow: "Sat morning" });
    expect(c.basis.label).toBe("your price first reels");
    expect(c.basis.hookAtS).toBe(2.6);
    expect(c.closest).toHaveLength(3);
    const lines = borrowFromCompare(c);
    expect(lines.join(" ")).toMatch(/0\.8s/);
    expect(lines.join(" ")).toMatch(/2\.6s/);
    // With too few similar reels, it falls back to all of yours and says so.
    const few = compareWithMine({ media: { ...media, hookType: "list", durationS: 38 }, metrics: m, hookAtS: null, hookLabel: "List", mine, yourWindow: null, theirWindow: null });
    expect(few.basis.label).toBe("your reels");
  });
});

describe("sample reels for Link Lab", () => {
  it("every example link resolves to a sample reel with comments and a video read", async () => {
    const links = sampleExampleLinks();
    expect(links.length).toBeGreaterThan(1);
    const provider = new SampleProvider();
    for (const l of links) {
      const code = parseInstagramLink(l.url);
      expect(code.ok && code.kind === "post").toBe(true);
      if (!code.ok || code.kind !== "post") continue;
      const detail = await provider.getMediaByCode(code.shortcode);
      expect(detail.post.views).toBeGreaterThan(0);
      const { comments, total } = await provider.listComments({ shortcode: code.shortcode, igMediaId: detail.post.igMediaId }, { limit: 30 });
      expect(comments).toHaveLength(30);
      expect(total).toBe(detail.post.comments);
      const v = sampleVideoFor(detail.post);
      expect(v.hookAtS).toBeGreaterThan(0);
      expect(v.structure.length).toBeGreaterThanOrEqual(2);
    }
    expect(sampleFindPost("nope")).toBeNull();
    await expect(provider.getMediaByCode("nope")).rejects.toThrow();
  });
});

describe("media ids", () => {
  it("decodes a post code to the exact id, where the JSON number is rounded", () => {
    // Real: this post's `id` was "3721429341889683794_…" but its numeric `pk` arrived as 3721429341889684000.
    expect(mediaIdFromShortcode("DOlLET8DOFS")).toBe("3721429341889683794");
    expect(Number("3721429341889683794").toString()).not.toBe("3721429341889683794"); // JavaScript can't hold it
    // The other real post from the same report: the decoded id is within rounding of the pk we saw.
    expect(Math.abs(Number(mediaIdFromShortcode("C3Kle_zymu4")) - 3299614534822161400)).toBeLessThan(512);
  });
  it("refuses codes that aren't plain ids", () => {
    expect(mediaIdFromShortcode("abc")).toBeNull();
    expect(mediaIdFromShortcode("DOlLET8DOFS!")).toBeNull();
    expect(mediaIdFromShortcode("A".repeat(28))).toBeNull();
    expect(isUnsafeId("3721429341889684000")).toBe(true);
    expect(isUnsafeId("8322739023")).toBe(false);
  });
});

describe("HikerAPI answers", () => {
  it("reads a post, its owner and the video link", () => {
    const body = { pk: "1", id: "1_2", code: "C9xT2kQ", media_type: 2, product_type: "clips", taken_at: 1_732_000_000, caption_text: "₹500 mein Rishikesh", play_count: 1_240_000, like_count: 86_000, comment_count: 2140, video_duration: 38, video_versions: [{ url: "https://cdn/video.mp4" }], user: { pk: "99", username: "TripWithRiya", full_name: "Riya", is_verified: true } };
    const d = mapMediaDetail(body);
    expect(d.post).toMatchObject({ shortcode: "C9xT2kQ", type: "reel", views: 1_240_000, comments: 2140 });
    expect(d.owner).toMatchObject({ username: "tripwithriya", igUserId: "99", verified: true });
    expect(d.videoUrl).toBe("https://cdn/video.mp4");
    expect(() => mapMediaDetail({})).toThrow();
  });
  it("reads comments from a plain or wrapped answer, with the next-page cursor", () => {
    const item = (t: string) => ({ pk: "5", text: t, user: { username: "aman" }, comment_like_count: 3, created_at_utc: 1_732_000_000 });
    expect(mapComments({ comments: [item("itinerary bhejo")], next_page_id: "abc" })).toMatchObject({ next: "abc", comments: [{ user: "aman", text: "itinerary bhejo", likes: 3 }] });
    expect(mapComments([{ comments: [item("hi")] }, "cursor1"]).next).toBe("cursor1");
    expect(mapComments({ response: { comments: [item("x")] } }).comments).toHaveLength(1);
    expect(mapComments({}).comments).toEqual([]);
  });
});

import { parseReportCommand } from "@/lib/linklab/commands";
import { numbersAreGrounded, ruleSummary, factLines } from "@/lib/linklab/summary";

describe("voice commands on a report", () => {
  it("switches tabs and adds points", () => {
    expect(parseReportCommand("comments dikhao")).toEqual({ kind: "tab", tab: "comments" });
    expect(parseReportCommand("compare tab kholo")).toEqual({ kind: "tab", tab: "compare" });
    expect(parseReportCommand("hook aur script dikhao")).toEqual({ kind: "tab", tab: "hook" });
    expect(parseReportCommand("audio bhi dikhao")).toEqual({ kind: "add_points", points: ["audio_trend"] });
    expect(parseReportCommand("caption aur hashtags bhi add karo")).toEqual({ kind: "add_points", points: ["caption_hashtags"] });
  });
  it("runs the design's three example commands as actions", () => {
    expect(parseReportCommand("Iska script likh ke do")).toEqual({ kind: "script" });
    expect(parseReportCommand("Hook ko meri style mein likho")).toEqual({ kind: "hook_style" });
    expect(parseReportCommand("Uske last 12 reels analyse karo")).toEqual({ kind: "profile" });
  });
  it("tracks, saves, makes ideas, and otherwise treats it as a question", () => {
    expect(parseReportCommand("isko track karo")).toEqual({ kind: "track" });
    expect(parseReportCommand("report save kar do")).toEqual({ kind: "save" });
    expect(parseReportCommand("mere liye ideas bana do")).toEqual({ kind: "ideas" });
    expect(parseReportCommand("ye reel itni kyun chali?")).toMatchObject({ kind: "ask" });
  });
});

describe("the short answer", () => {
  const facts = {
    media: { shortcode: "A", permalink: "", type: "reel", takenAt: new Date().toISOString(), caption: "₹500 mein Rishikesh", hookText: "₹500 mein Rishikesh", hookType: "price", durationS: 38, audio: null, audioName: null, thumbnailUrl: null, views: 1_240_000, likes: 86_000, comments: 2140, saves: null, shares: null, hashtags: [], weekday: 5, postedHour: 20, igMediaId: "1" },
    owner: { username: "tripwithriya", fullName: "Riya", followers: 100_000, igUserId: "9", profilePicUrl: null, verified: false },
    usual: { median: 300_000, reelsRead: 12, recent: [], hookMix: [], postingWindow: null },
    comments: null,
    video: { hasSpeech: true, language: "Hinglish", hookAtS: 0.8, hookLine: "₹500. Ek din. Rishikesh.", hookKind: "both", hookType: "price", transcript: [], onScreenText: [], structure: [], shots: { cuts: 8, style: "", setting: "" }, audio: { kind: "talking", music: null, description: "" }, cta: null, whyItWorks: [], hooksToBorrow: [], by: "gemini" },
    compare: null,
    points: ["hook_timing", "views_vs_usual"],
  } as never;
  it("builds a sentence from the facts alone, with the key number highlighted", () => {
    const s = ruleSummary(facts);
    expect(s.text).toMatch(/4\.1×/);
    expect(s.text).toMatch(/0\.8 seconds/);
    expect(s.highlight).toBeTruthy();
    expect(s.text.includes(s.highlight!)).toBe(true);
  });
  it("rejects a model answer that contains a number we didn't give", () => {
    const facts2 = factLines(facts).map((l) => l.text).join("\n");
    expect(numbersAreGrounded("It beat their usual by 4.1× and the hook lands at 0.8 seconds.", facts2)).toBe(true);
    expect(numbersAreGrounded("It beat their usual by 9× and the hook lands at 0.8 seconds.", facts2)).toBe(false);
  });
});
