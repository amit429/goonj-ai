import { describe, expect, it } from "vitest";
import { citationsIn, hasCitation, highlightOf, insertCitations, labelFromUrl, mergeSameSources, parseResearchText, renumber, segmentsOf, stripMarkers } from "@/lib/research/cite";
import { followerRange, planCost, placeIn, rulePlan } from "@/lib/research/plan";
import { audioSection, buildSections, formatsSection, hashtagsSection, hooksSection, mineSection, topQuarter, topReelsSection } from "@/lib/research/sections";
import { type NicheScan, type ScanReel, SCAN_REQUESTS } from "@/lib/research/types";

describe("placing citations", () => {
  const text = "Brands pay ₹12,000 to ₹35,000 for one reel. Hostels often pay in stays.";
  const bytesTo = (s: string) => Buffer.byteLength(s, "utf8");
  it("counts offsets in bytes, so a rupee sign (3 bytes) doesn't shift the marker", () => {
    const end = bytesTo("Brands pay ₹12,000 to ₹35,000 for one reel");
    const out = insertCitations(text, [{ segment: { endIndex: end }, groundingChunkIndices: [0, 2] }], (i) => i + 1);
    expect(out).toBe("Brands pay ₹12,000 to ₹35,000 for one reel[1,3]. Hostels often pay in stays.");
  });
  it("places several markers without disturbing each other, and never splits a character", () => {
    const e1 = bytesTo("Brands pay ₹12,000 to ₹35,000 for one reel");
    const e2 = bytesTo(text) - 1; // before the final full stop
    const midRupee = bytesTo("Brands pay ") + 1; // inside the 3-byte ₹
    const out = insertCitations(text, [{ segment: { endIndex: e2 }, groundingChunkIndices: [1] }, { segment: { endIndex: e1 }, groundingChunkIndices: [0] }, { segment: { endIndex: midRupee }, groundingChunkIndices: [3] }], (i) => i + 1);
    expect(out).toContain("one reel[1].");
    expect(out).toContain("in stays[2].");
    expect(out).toContain("₹[4]12,000"); // moved forward past the whole character
    expect(out).not.toContain("�");
  });
  it("ignores supports with no source or no position", () => {
    expect(insertCitations(text, [{ segment: { endIndex: 5 }, groundingChunkIndices: [] }, { groundingChunkIndices: [0] }], (i) => i + 1)).toBe(text);
  });
  it("renumbers sources in the order they are first cited and drops the uncited", () => {
    const sources = [1, 2, 3, 4].map((n) => ({ n, title: `s${n}`, host: `h${n}`, url: `https://h${n}.com` }));
    const r = renumber("A[4]. B[2,4]. C[4].", sources);
    expect(r.text).toBe("A[1]. B[1,2]. C[1].");
    expect(r.sources.map((s) => s.host)).toEqual(["h4", "h2"]);
    expect(r.sources.map((s) => s.n)).toEqual([1, 2]);
  });
  it("splits text into words and superscript citations", () => {
    expect(segmentsOf("Pay is ₹10K[1,3] at the top[2].")).toEqual([{ t: "text", v: "Pay is ₹10K" }, { t: "cite", n: [1, 3] }, { t: "text", v: " at the top" }, { t: "cite", n: [2] }, { t: "text", v: "." }]);
    expect(hasCitation("no marker here")).toBe(false);
    expect(citationsIn("a[1,2] b[3]")).toEqual([1, 2, 3]);
    expect(stripMarkers("Pay is ₹10K[1,3] ok .")).toBe("Pay is ₹10K ok.");
  });
});

describe("merging the same page cited twice", () => {
  const src = (n: number, url: string) => ({ n, title: `t${n}`, host: "h", url });
  it("keeps one source per page and points every citation at it", () => {
    const r = mergeSameSources("A[1]. B[2,5]. C[3]. D[5].", [src(1, "https://a.com/x"), src(2, "https://b.com/y"), src(3, "https://c.com/z"), src(5, "https://a.com/x")]);
    expect(r.sources.map((s) => s.url)).toEqual(["https://a.com/x", "https://b.com/y", "https://c.com/z"]);
    expect(r.text).toBe("A[1]. B[1,2]. C[3]. D[1].");
    expect(r.sources.map((s) => s.n)).toEqual([1, 2, 3]);
  });
  it("leaves distinct pages alone", () => {
    const sources = [src(1, "https://a.com/x"), src(2, "https://a.com/y")];
    expect(mergeSameSources("A[1]. B[2].", sources)).toEqual({ text: "A[1]. B[2].", sources });
  });
});

describe("reading a grounded answer", () => {
  it("reads the labelled format, keeps only cited key points, and the table's sources", () => {
    const text = `SHORT ANSWER:\nBrands usually pay ₹12,000–₹35,000 for one reel[1,3].\n\nKEY POINTS:\n- Engagement moves the price more than followers[1].\n- A claim with no source at all.\n- Bundles are the common ask[3].\n\nTABLE:\n| Deliverable | Typical range | Source |\n| :--- | :--- | :--- |\n| 1 reel | ₹12K–₹35K[1,3] | |\n| 1 reel + 2 stories | ₹20K–₹45K[3] | |\n\nASK NEXT:\n- How should I price usage rights?\n- Which brands are hiring?`;
    const p = parseResearchText(text);
    expect(p.short).toBe("Brands usually pay ₹12,000–₹35,000 for one reel[1,3].");
    expect(p.points).toEqual(["Engagement moves the price more than followers[1].", "Bundles are the common ask[3]."]);
    expect(p.table!.headers).toEqual(["Deliverable", "Typical range", "Source"]);
    expect(p.table!.rows[0]).toEqual({ cells: ["1 reel", "₹12K–₹35K", ""], sources: [1, 3] });
    expect(p.askNext).toEqual(["How should I price usage rights?", "Which brands are hiring?"]);
  });
  it("also reads plain markdown when the model ignores the format", () => {
    const text = "For travel creators with 50,000 followers, a reel pays ₹10,000 to ₹35,000[1,2].\n\n### Rates\n* **Marketplace:** ₹4,500–₹8,500[1].\n* Uncited note.\n\n| Type | Range |\n| --- | --- |\n| Direct | ₹6,000[2] |";
    const p = parseResearchText(text);
    expect(p.short).toContain("₹10,000 to ₹35,000");
    expect(p.points).toEqual(["Marketplace: ₹4,500–₹8,500[1]."]);
    expect(p.table!.rows[0].sources).toEqual([2]);
  });
  it("picks the figure to highlight and a readable source label", () => {
    expect(highlightOf("Brands pay ₹12,000–₹35,000[1] per reel.")).toBe("₹12,000–₹35,000");
    expect(highlightOf("It grew 41% last year.")).toBe("41%");
    expect(highlightOf("No figures at all.")).toBeNull();
    expect(labelFromUrl("https://retales.in/blog/creator-rate-guide-2026", "retales.in")).toBe("Creator rate guide 2026");
    expect(labelFromUrl("https://retales.in/", "retales.in")).toBe("retales.in");
  });
});

describe("working out what a question needs", () => {
  const ctx = { niches: ["travel", "food"], followers: 48_000 };
  it("sends market questions to the web only", () => {
    const p = rulePlan("Brands 50K wale fitness creator ko ek reel ka kitna dete hain?", ctx);
    expect(p.web).not.toBeNull();
    expect(p.niche).toBeNull();
    expect(rulePlan("Instagram ne December mein kya badla?", ctx).niche).toBeNull();
    expect(rulePlan("ASCI rules for paid partnerships", ctx).web).not.toBeNull();
  });
  it("sends 'top creators' and 'viral hooks' to Instagram, with the place and follower range", () => {
    const p = rulePlan("Pune ke food creators, 20K se 200K wale, top 10 dikhao", ctx);
    expect(p.web).toBeNull();
    expect(p.niche).toMatchObject({ place: "Pune", minFollowers: 20_000, maxFollowers: 200_000 });
    expect(p.niche!.keyword).toContain("pune");
    expect(p.niche!.show).toContain("creators");
    const h = rulePlan("Fitness niche mein viral hooks kya hain?", ctx);
    expect(h.niche!.show).toEqual(["hooks"]);
    expect(h.niche!.label).toMatch(/fitness/i);
  });
  it("uses both when the question needs both (no global ranking exists), and the creator's niche for 'my niche'", () => {
    const p = rulePlan("Top 5 creators in India right now", ctx);
    expect(p.web).not.toBeNull();
    expect(p.niche).not.toBeNull();
    expect(rulePlan("my niche mein kya chal raha hai", ctx).niche!.label).toMatch(/travel/i);
  });
  it("notices when they want it compared with their own page", () => {
    expect(rulePlan("Top travel creators, aur meri reels se compare karo", ctx).compareWithMine).toBe(true);
    expect(rulePlan("ASCI rules", ctx).compareWithMine).toBe(false);
  });
  it("reads follower ranges and places, and prices the plan in Instagram requests", () => {
    expect(followerRange("20K se 200K wale")).toEqual({ min: 20_000, max: 200_000 });
    expect(followerRange("50K wale fitness creators")).toEqual({ min: 25_000, max: 100_000 });
    expect(followerRange("koi range nahi")).toBeNull();
    expect(placeIn("hostels in goa")).toBe("Goa");
    const p = rulePlan("viral hooks in travel", ctx);
    expect(planCost(p, false)).toBe(SCAN_REQUESTS);
    expect(planCost(p, true)).toBe(0);
    expect(planCost(rulePlan("ASCI rules", ctx), false)).toBe(0);
  });
});

const reel = (o: Partial<ScanReel> & { shortcode: string; creator: string; breakout: number }): ScanReel => ({ title: o.shortcode, views: Math.round(100_000 * o.breakout), likes: 1000, comments: 50, durationS: 30, takenAt: new Date().toISOString(), hookType: "statement", audio: "original", audioName: null, hashtags: [], permalink: `https://www.instagram.com/reel/${o.shortcode}/`, ...o });
const scan: NicheScan = {
  label: "Travel creators",
  source: "sample",
  scannedAt: new Date().toISOString(),
  creators: [{ username: "a", medianViews: 100_000 }, { username: "b", medianViews: 50_000 }, { username: "c", medianViews: 20_000 }] as never,
  reels: [
    reel({ shortcode: "r1", creator: "a", breakout: 4, hookType: "price", durationS: 20, hashtags: ["#goa", "#budget"], audio: "licensed", audioName: "Sound X" }),
    reel({ shortcode: "r2", creator: "b", breakout: 3, hookType: "price", durationS: 25, hashtags: ["#goa", "#budget"], audio: "licensed", audioName: "Sound X" }),
    reel({ shortcode: "r3", creator: "c", breakout: 2.5, hookType: "list", durationS: 40, hashtags: ["#goa"] }),
    reel({ shortcode: "r4", creator: "a", breakout: 2, hookType: "list", durationS: 45 }),
    reel({ shortcode: "r5", creator: "b", breakout: 1.5, hookType: "price", durationS: 22, hashtags: ["#budget"] }),
    reel({ shortcode: "r6", creator: "c", breakout: 1, hookType: "question", durationS: 35 }),
    reel({ shortcode: "r7", creator: "a", breakout: 0.8, hookType: "question", durationS: 70 }),
    reel({ shortcode: "r8", creator: "b", breakout: 0.5, hookType: "statement", durationS: 28 }),
  ],
};

describe("Instagram sections", () => {
  it("ranks top reels by breakout score and states what that means", () => {
    const s = topReelsSection(scan) as Extract<ReturnType<typeof topReelsSection>, { kind: "top_reels" }>;
    expect(s.reels.map((r) => r.shortcode).slice(0, 3)).toEqual(["r1", "r2", "r3"]);
    expect(s.basis).toMatch(/breakout score/);
    expect(s.used).toEqual({ creators: 3, reels: 8 });
    expect(topQuarter(scan.reels).length).toBe(5);
  });
  it("groups hooks into patterns with counts, median breakout and examples", () => {
    const s = hooksSection(scan) as Extract<ReturnType<typeof hooksSection>, { kind: "hooks" }>;
    expect(s.patterns[0]).toMatchObject({ type: "price", reels: 3, medianBreakout: 3 });
    expect(s.patterns[0].examples[0].creator).toBe("a");
    expect(s.patterns.map((p) => p.type)).not.toContain("statement"); // only one example of it among the top... fewer than 2 reels? it has 2, so it may show; just never empty
  });
  it("counts formats by length and audio, hashtags among the top quarter, and sounds reused", () => {
    const f = formatsSection(scan) as Extract<ReturnType<typeof formatsSection>, { kind: "formats" }>;
    expect(f.lengths.reduce((n, l) => n + l.reels, 0)).toBe(8);
    expect(f.audio.map((a) => a.label)).toContain("Licensed / trending audio");
    const h = hashtagsSection(scan) as Extract<ReturnType<typeof hashtagsSection>, { kind: "hashtags" }>;
    expect(h.tags[0]).toEqual({ tag: "#goa", reels: 3 });
    const a = audioSection(scan) as Extract<ReturnType<typeof audioSection>, { kind: "audio" }>;
    expect(a.sounds).toEqual([{ name: "Sound X", reels: 2, creators: 2 }]);
    expect(a.basis).toMatch(/doesn't publish what is trending/);
  });
  it("compares with your page using only numbers both sides have", () => {
    const m = mineSection(scan, { username: "kabir", medianViews: 40_000, medianLength: 44, hookMix: [{ type: "list", reels: 5, medianRatio: 1.4 }, { type: "price", reels: 3, medianRatio: 1.1 }] }) as Extract<ReturnType<typeof mineSection>, { kind: "mine" }>;
    expect(m.rows[0]).toEqual({ label: "Median views per reel", yours: "40K", niche: "50K" });
    expect(m.lines.join(" ")).toMatch(/Price first hooks lead in this niche/);
    expect(m.lines.join(" ")).toMatch(/yours about 44s/);
  });
  it("builds only the sections asked for, in reading order", () => {
    const s = buildSections(scan, ["hooks", "creators"], { min: 20_000, max: 200_000 });
    expect(s.map((x) => x.kind)).toEqual(["creators", "hooks"]);
    expect(s[0].basis).toMatch(/20K–200K followers/);
  });
});
