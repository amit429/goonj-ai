import { describe, expect, it } from "vitest";
import { highlight, pickups } from "@/lib/voice/pickups";

const NOW = new Date("2026-12-01T10:00:00+05:30");
const SPOKEN = "Okay so December mein I want to do a Goa series, like four reels, Tuesday and Friday evenings… and boAt wala deal — fifteenth no, eighteenth deadline hai";

describe("what Goonj picks up while you talk", () => {
  it("finds the calendar plan, the deal with its corrected date, and the series", () => {
    const p = pickups(SPOKEN, NOW);
    expect(p).toContainEqual({ kind: "calendar", text: "4 posts · Tue & Fri" });
    expect(p).toContainEqual({ kind: "deal", text: "boAt · due 18 Dec" });
    expect(p).toContainEqual({ kind: "idea", text: "Goa series" });
  });

  it("says nothing when there is nothing to pick up", () => {
    expect(pickups("hello kya haal hai", NOW)).toEqual([]);
  });

  it("highlights dates, money and the deal, and strikes the corrected date", () => {
    const pieces = highlight(SPOKEN);
    expect(pieces.find((p) => p.struck)?.text.toLowerCase()).toBe("fifteenth");
    const hot = pieces.filter((p) => p.hot).map((p) => p.text.toLowerCase());
    expect(hot).toContain("eighteenth");
    expect(hot.some((h) => h.includes("goa series"))).toBe(true);
    expect(hot.some((h) => h.includes("boat wala deal"))).toBe(true);
    expect(pieces.map((p) => p.text).join("")).toBe(SPOKEN);
  });

  it("takes the month from the sentence, or the next month when the day has passed", () => {
    const late = new Date("2026-11-30T10:00:00+05:30");
    expect(pickups(SPOKEN, late)).toContainEqual({ kind: "deal", text: "boAt · due 18 Dec" });
    expect(pickups("boAt wala deal 18th deadline", late)).toContainEqual({ kind: "deal", text: "boAt · due 18 Dec" });
    expect(pickups("boAt wala deal 18th deadline", new Date("2026-11-10T10:00:00+05:30"))).toContainEqual({ kind: "deal", text: "boAt · due 18 Nov" });
  });

  it("notices money", () => {
    expect(pickups("Zostel ne 45K offer kiya", NOW).some((p) => p.kind === "deal")).toBe(true);
  });
});
