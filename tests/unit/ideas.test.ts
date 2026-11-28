import { describe, expect, it } from "vitest";
import { inferScriptIntent, matchIdea, parseBoardCommandRules, type BoardIdea, type BoardTodo } from "@/lib/ideas/commands";
import { applyEdit, currentValue } from "@/server/ideas/script-writer";
import { normaliseBeats, ruleScript, splitBeats } from "@/lib/ideas/rule-script";
import { scriptBodySchema, wordBudget } from "@/lib/ideas/types";

const idea = (id: string, title: string, over: Partial<BoardIdea> = {}): BoardIdea => ({ id, title, status: "idea", pillar: "Budget travel", effort: "Medium effort", hook: "", ...over });
const ideas = [
  idea("a", "Gokarna on ₹3K, no plan", { effort: "Low effort" }),
  idea("b", "Expectation vs my ₹5K Goa budget", { pillar: "Comedy" }),
  idea("c", "Hostel food ranked, part 2", { pillar: "Street food", effort: "Low effort" }),
  idea("d", "Every rupee is a vote: Gokarna edition"),
];
const todos: BoardTodo[] = [{ id: "t1", text: "Reply to Zostel with rate card", done: false }];

describe("board voice commands (no-key rules)", () => {
  it("moves an idea by its words", () => {
    expect(parseBoardCommandRules("Hostel food part 2 ko Ready mein daalo", ideas, todos)).toEqual({ kind: "move", ideaId: "c", status: "ready" });
    expect(parseBoardCommandRules("idea 2 ko scripting mein daalo", ideas, todos)).toEqual({ kind: "move", ideaId: "b", status: "scripting" });
  });
  it("doesn't guess between two equally close ideas", () => {
    expect(matchIdea(ideas, "gokarna")).toBeNull(); // 'a' and 'd' both mention Gokarna
    expect(matchIdea(ideas, "gokarna plan")?.id).toBe("a");
  });
  it("filters by pillar and clears the filter", () => {
    expect(parseBoardCommandRules("Comedy wale ideas dikhao", ideas, todos)).toEqual({ kind: "filter", pillar: "Comedy" });
    expect(parseBoardCommandRules("sab ideas dikhao", ideas, todos)).toEqual({ kind: "filter", pillar: null });
  });
  it("answers 'which is easiest' from the cards", () => {
    const r = parseBoardCommandRules("Sabse aasan idea kaunsa hai?", ideas, todos);
    expect(r).toMatchObject({ kind: "answer", ideaIds: ["a", "c"] });
  });
  it("starts a script, with duration and language when said", () => {
    expect(parseBoardCommandRules("Hostel food wale idea ka script likho, 30 second, Hinglish mein", ideas, todos)).toEqual({ kind: "write_script", ideaId: "c", durationS: 30, lang: "hinglish" });
  });
  it("ticks off a to-do and treats a long thought as a new idea", () => {
    expect(parseBoardCommandRules("Zostel wala reply ho gaya", ideas, todos)).toEqual({ kind: "todo_done", todoId: "t1" });
    expect(parseBoardCommandRules("Ek reel banani hai jisme main sirf local buses se Goa jaunga", ideas, todos).kind).toBe("create_idea");
    expect(parseBoardCommandRules("hmm", ideas, todos).kind).toBe("unclear");
  });
});

describe("script shape", () => {
  it("budgets spoken words by duration", () => {
    expect(wordBudget(30)).toBe(78);
  });
  it("requires timed beats, a shot list and tags", () => {
    const ok = { hook: "₹5,000 mein Goa?", beats: [1, 2, 3].map((i) => ({ from: i, to: i + 1, say: "x", onScreen: "" })), shotList: ["a", "b", "c"], caption: "cap", keywords: ["a", "b", "c"], hashtags: ["a", "b", "c", "d", "e"], why: { points: [], sources: [] } };
    expect(scriptBodySchema.safeParse(ok).success).toBe(true);
    expect(scriptBodySchema.safeParse({ ...ok, beats: [] }).success).toBe(false);
  });
});

describe("script editor voice intent", () => {
  const counts = { beats: 5, shots: 5 };
  it("finds the part named in the words", () => {
    expect(inferScriptIntent("hook aur punchy, price pehle", counts)).toEqual({ kind: "edit", target: { field: "hook" } });
    expect(inferScriptIntent("Caption chhota karo", counts)).toEqual({ kind: "edit", target: { field: "caption" } });
    expect(inferScriptIntent("Shot 3 ko simple karo", counts)).toEqual({ kind: "edit", target: { field: "shot", index: 2 } });
    expect(inferScriptIntent("beat 2 mein aur number daalo", counts)).toEqual({ kind: "edit", target: { field: "beat", index: 1 } });
  });
  it("leaves the part open when only a selection can say which", () => {
    expect(inferScriptIntent("aur punchy karo", counts)).toEqual({ kind: "edit", target: null });
  });
  it("treats language and length as a rewrite of the whole script", () => {
    expect(inferScriptIntent("English version bhi do", counts)).toEqual({ kind: "rewrite", lang: "english", durationS: null });
    expect(inferScriptIntent("isko 45 second ka banao", counts)).toEqual({ kind: "rewrite", lang: null, durationS: 45 });
    expect(inferScriptIntent("caption english mein karo", counts).kind).toBe("edit");
  });
});

describe("script structure", () => {
  it("rule scripts run back to back from 0 to the full duration", () => {
    for (const d of [15, 30, 45, 60]) {
      const s = ruleScript({ title: "Goa in ₹5K", hook: "", format: "" }, d, "hinglish");
      expect(s.beats[0].from).toBe(0);
      expect(s.beats.at(-1)!.to).toBe(d);
      s.beats.slice(1).forEach((b, i) => expect(b.from).toBe(s.beats[i].to));
    }
    expect(splitBeats(30, 5)).toHaveLength(5);
  });
  it("repairs drifting beat timings from the model", () => {
    const beats = [{ from: 0, to: 4, say: "a", onScreen: "" }, { from: 6, to: 12, say: "b", onScreen: "" }, { from: 12, to: 25, say: "c", onScreen: "" }];
    const fixed = normaliseBeats(beats, 30);
    expect(fixed.map((b) => [b.from, b.to])).toEqual([[0, 4], [4, 12], [12, 30]]);
  });
  it("an edit changes only the chosen part", () => {
    const body = ruleScript({ title: "Goa in ₹5K", hook: "Goa ₹5K mein?", format: "" }, 30, "hinglish");
    const next = applyEdit(body, { field: "shot", index: 1 }, "A new shot");
    expect(next.shotList[1]).toBe("A new shot");
    expect(next.hook).toBe(body.hook);
    expect(next.beats).toEqual(body.beats);
    expect(currentValue(next, { field: "shot", index: 1 })).toBe("A new shot");
    // Editing the hook keeps beat 1 (the spoken hook) in step with it.
    expect(applyEdit(body, { field: "hook" }, "New hook").beats[0].say).toBe("New hook");
  });
});
