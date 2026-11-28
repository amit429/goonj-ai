import { describe, expect, it } from "vitest";
import { baselineViews, featuresOf } from "@/lib/insights/features";
import { forYou, istDayStart, kpis, postingHeatmap, viewsByDay, type HomePost } from "@/lib/insights/home-stats";
import { samplePosts, sampleFollowerHistory } from "@/server/instagram/sample-data";

const now = new Date("2026-11-28T08:00:00Z"); // Sat 1:30 pm IST

function postsFor(username: string): HomePost[] {
  const raw = samplePosts(username, now);
  const baseline = baselineViews(raw);
  return raw.map((p, i) => ({ id: String(i), ...p, ...featuresOf(p, baseline) }));
}

describe("home stats", () => {
  const posts = postsFor("kabir.onthego");
  const snapshots = [
    { capturedOn: new Date("2026-11-28"), followers: 48210 },
    ...sampleFollowerHistory("kabir.onthego", now).map((h) => ({ capturedOn: h.date, followers: h.followers })),
  ];

  it("computes the stat cards for the last 7 days", () => {
    const k = kpis(posts, snapshots, 48210, 7, now);
    expect(k.followers.delta).toBeGreaterThan(0);
    expect(k.followers.change).toBeGreaterThan(0);
    expect(k.reelViews.value).toBeGreaterThan(0);
    expect(k.reelViews.usual).toBeCloseTo(26600, -3);
    expect(k.engagement.value).toBeGreaterThan(0.04);
    expect(k.engagement.value).toBeLessThan(0.1);
    expect(k.saves.value).toBeGreaterThan(0);
    for (const card of [k.followers, k.reelViews, k.engagement, k.saves]) expect(card.spark).toHaveLength(7);
  });

  it("buckets reel views by IST day, week and quarter", () => {
    const week = viewsByDay(posts, 7, now);
    expect(week.bars).toHaveLength(7);
    expect(week.bars.at(-1)?.label).toBe("Sat");
    expect(week.total).toBe(week.bars.reduce((s, b) => s + b.views, 0));
    expect(week.takeaway).toMatch(/drove \d+% of the week/);
    expect(viewsByDay(posts, 30, now).bars).toHaveLength(30);
    expect(viewsByDay(posts, 90, now).bars).toHaveLength(13);
  });

  it("builds a weekday × time heatmap with the evening strongest", () => {
    const heat = postingHeatmap(posts);
    expect(heat).toHaveLength(7);
    expect(heat.every((row) => row.length === 6)).toBe(true);
    const evening = heat.flatMap((row) => [row[4], row[5]]).filter((c) => c.ratio != null).map((c) => c.ratio!);
    const morning = heat.flatMap((row) => [row[0], row[1], row[2]]).filter((c) => c.ratio != null).map((c) => c.ratio!);
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(avg(evening)).toBeGreaterThan(avg(morning));
  });

  it("writes the phone feed from real numbers", () => {
    const items = forYou(posts, [{ username: "tripwithriya", posts: postsFor("tripwithriya") }], { label: "Thu–Sat, 9 pm–midnight", lift: 1.7 }, now);
    const kinds = items.map((i) => i.kind);
    expect(kinds).toContain("flop"); // Kabir's last reel flopped
    expect(kinds).toContain("best-time");
    expect(items.find((i) => i.kind === "flop")?.title).toMatch(/Is Lonavala overrated/);
  });

  it("finds midnight IST correctly", () => {
    // 2026-11-27 19:00 UTC is 28 Nov 00:30 IST → day starts 27 Nov 18:30 UTC.
    expect(new Date(istDayStart(new Date("2026-11-27T19:00:00Z"))).toISOString()).toBe("2026-11-27T18:30:00.000Z");
  });
});
