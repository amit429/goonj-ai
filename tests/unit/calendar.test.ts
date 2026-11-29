import { describe, expect, it } from "vitest";
import { istInstant, istKeyOf, istTimeOf, monthGrid, mondayOf, shiftMonth, weekDays } from "@/lib/calendar/dates";
import { describeCalOps, parseCalendarSpeech, parseTime } from "@/lib/calendar/speech";
import type { CalItem } from "@/lib/calendar/types";

// Sunday 29 Nov 2026, evening in India.
const NOW = new Date("2026-11-29T18:00:00+05:30");
const ev = (id: string, title: string, day: string, time: string, kind: "post" | "shoot" = "post"): CalItem => ({
  id, source: "event", kind, title, subtitle: "", day, time, done: false,
  event: { kind, title, day, time, durationMin: null, format: "Reel", location: "", note: "" },
});

describe("calendar dates", () => {
  it("reads India's day and clock from an instant, and back", () => {
    const at = istInstant("2026-12-08", "19:30");
    expect(at.toISOString()).toBe("2026-12-08T14:00:00.000Z");
    expect(istKeyOf(at)).toBe("2026-12-08");
    expect(istTimeOf(at)).toBe("19:30");
    // Late evening in India is already the next day in UTC.
    expect(istKeyOf(new Date("2026-12-07T20:00:00Z"))).toBe("2026-12-08");
  });
  it("weeks start on Monday", () => {
    expect(mondayOf("2026-12-08")).toBe("2026-12-07");
    expect(mondayOf("2026-12-06")).toBe("2026-11-30");
    expect(weekDays("2026-12-09")).toHaveLength(7);
    expect(weekDays("2026-12-09")[0]).toBe("2026-12-07");
  });
  it("lays a month out in whole weeks", () => {
    const g = monthGrid("2026-12-15");
    expect(g.every((w) => w.length === 7)).toBe(true);
    expect(g[0][0]).toBe("2026-11-30");
    expect(g.flat()).toContain("2026-12-31");
    expect(shiftMonth("2026-12-15", 1)).toBe("2027-01-01");
    expect(shiftMonth("2026-01-15", -1)).toBe("2025-12-01");
  });
});

describe("calendar words", () => {
  it("reads times", () => {
    expect(parseTime("Thursday 7:30 pm Goa shoot")).toBe("19:30");
    expect(parseTime("kal 4 baje shoot")).toBe("16:00");
    expect(parseTime("Saturday morning")).toBe("10:00");
    expect(parseTime("deadline is the 18th")).toBeNull();
    expect(parseTime("12 am")).toBe("00:00");
  });

  it("adds a shoot with its day and time", () => {
    const r = parseCalendarSpeech("Thursday 7:30 pm Goa myths shoot", [], NOW);
    expect(r.ops).toHaveLength(1);
    expect(r.ops[0]).toMatchObject({ type: "add", fields: { kind: "shoot", day: "2026-12-03", time: "19:30", title: "Shoot: Goa myths" } });
  });

  it("adds a post with a default evening time and a format", () => {
    const r = parseCalendarSpeech("post Goa series part 2 Tuesday", [], NOW);
    expect(r.ops[0]).toMatchObject({ type: "add", fields: { kind: "post", day: "2026-12-01", time: "19:00", format: "Reel" } });
  });

  it("spreads 'four reels Tuesday and Friday evenings' over the next four of those days", () => {
    const r = parseCalendarSpeech("Goa series four reels Tuesday and Friday evenings", [], NOW);
    expect(r.ops.map((o) => (o.type === "add" ? o.fields.day : ""))).toEqual(["2026-12-01", "2026-12-04", "2026-12-08", "2026-12-11"]);
    expect(r.ops[1]).toMatchObject({ fields: { title: "Goa series #2", time: "19:00" } });
  });

  it("asks which day when there is none, instead of guessing", () => {
    const r = parseCalendarSpeech("add the Goa shoot", [], NOW);
    expect(r.ops).toEqual([]);
    expect(r.clarify).toMatch(/Which day/);
  });

  it("moves 'Friday's reel to Saturday morning', keeping what is not said", () => {
    const items = [ev("a", "Goa series #2", "2026-12-04", "19:00"), ev("b", "Shoot: B-roll", "2026-12-02", "16:00", "shoot")];
    const r = parseCalendarSpeech("Move Friday's reel to Saturday morning", items, NOW);
    expect(r.ops).toEqual([{ type: "move", id: "a", title: "Goa series #2", from: { day: "2026-12-04", time: "19:00" }, to: { day: "2026-12-05", time: "10:00" } }]);
    // Only the time is said: the day stays.
    const t = parseCalendarSpeech("move Friday's reel to 8 pm", items, NOW);
    expect(t.ops[0]).toMatchObject({ to: { day: "2026-12-04", time: "20:00" } });
  });

  it("cancels what is named, and asks when two match", () => {
    const items = [ev("a", "Goa series #2", "2026-12-04", "19:00"), ev("c", "Goa series #3", "2026-12-04", "21:00")];
    expect(parseCalendarSpeech("cancel Friday's reel", items, NOW).clarify).toMatch(/Which one/);
    expect(parseCalendarSpeech("cancel Friday's reel #3 Goa", items, NOW).ops[0]).toMatchObject({ type: "delete", id: "c" });
    expect(parseCalendarSpeech("cancel Monday shoot", items, NOW).clarify).toMatch(/couldn't find/);
  });

  it("never moves a deal date or a posted reel: only what you planned", () => {
    const deal: CalItem = { id: "d", source: "deal", kind: "deal", title: "boAt — draft", subtitle: "", day: "2026-12-04", time: null, done: false };
    expect(parseCalendarSpeech("move Friday's boAt to Saturday", [deal], NOW).clarify).toMatch(/couldn't find/);
  });

  it("describes what it will do in plain words", () => {
    const r = parseCalendarSpeech("Thursday 7:30 pm Goa myths shoot", [], NOW);
    expect(describeCalOps(r.ops)[0]).toMatch(/^Add shoot: Shoot: Goa myths · Thursday,? 3 Dec 19:30$/);
  });
});
