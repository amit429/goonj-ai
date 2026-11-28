import { type Beat, type Lang, type ScriptBody, hashtagsClean } from "./types";

/**
 * The script Goonj writes when no Gemini key is set: a sound skeleton built
 * from the idea's own words (hook → setup → proof → payoff → ask). It says so
 * on screen, and every line stays editable by hand.
 */
const ASK: Record<Lang, string> = {
  hinglish: "Tum batao, tum kya karte? Comment mein likho.",
  hindi: "आप बताइए, आप क्या करते? कमेंट में लिखिए।",
  english: "What would you do? Tell me in the comments.",
};
const PLACEHOLDER: Record<Lang, [string, string, string]> = {
  hinglish: ["Yahan batao ki kya hone wala hai", "Ek example ya number dikhao", "Result dikhao"],
  hindi: ["यहाँ बताइए कि क्या होने वाला है", "एक उदाहरण या संख्या दिखाइए", "नतीजा दिखाइए"],
  english: ["Say what is about to happen", "Show one example or number", "Show the result"],
};

/** Splits 0..duration into n back-to-back beats, the hook taking about 10%. */
export function splitBeats(durationS: number, n: number): { from: number; to: number }[] {
  const hookEnd = Math.max(2, Math.min(5, Math.round(durationS * 0.1)));
  const rest = durationS - hookEnd;
  const out: { from: number; to: number }[] = [{ from: 0, to: hookEnd }];
  for (let i = 0; i < n - 1; i++) {
    const from = i === 0 ? hookEnd : out[i].to;
    const to = i === n - 2 ? durationS : Math.round(hookEnd + (rest * (i + 1)) / (n - 1));
    out.push({ from, to });
  }
  return out;
}

export function ruleScript(idea: { title: string; hook: string; format: string }, durationS: number, lang: Lang): ScriptBody {
  const hook = idea.hook.trim() || idea.title;
  const [setup, proof, payoff] = PLACEHOLDER[lang];
  const spans = splitBeats(durationS, 5);
  const lines = [hook, setup, proof, payoff, ASK[lang]];
  const plain = idea.title.replace(/[\s,.;:!?]+$/, "");
  const screens = [plain.split(/\s+/).slice(0, 5).join(" "), "", "", "", "Comment your pick 👇"];
  const beats: Beat[] = spans.map((s, i) => ({ ...s, say: lines[i], onScreen: screens[i] }));
  const words = idea.title.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 2);
  return {
    hook,
    beats,
    shotList: ["Talking to camera, close up", "B-roll of the place or thing", "Text card with the key number", "A reaction or reveal shot", "Closing shot, looking at camera"],
    caption: `${plain}. Tum kya sochte ho? 👇`,
    // Padded so a very short title still gives a usable set.
    keywords: [...new Set([plain.toLowerCase().slice(0, 40), ...words.slice(0, 4), "reels india", "creator tips", "trending reels"])].slice(0, 6),
    hashtags: [...new Set(hashtagsClean(["reelsindia", "indiancreators", ...words.slice(0, 4), "viral", "explore", "trending"]))].slice(0, 10),
    why: { points: ["A first draft from your idea's words. Add a Gemini key for a script that uses your page's data."], sources: [] },
  };
}

/** Beats must run back to back from 0 to the full duration; models drift on this. */
export function normaliseBeats(beats: Beat[], durationS: number): Beat[] {
  const sorted = [...beats].sort((a, b) => a.from - b.from);
  return sorted.map((b, i) => {
    const from = i === 0 ? 0 : sorted[i - 1].to;
    const to = i === sorted.length - 1 ? durationS : Math.min(Math.max(Math.round(b.to), from + 1), durationS - (sorted.length - 1 - i));
    return { ...b, from, to };
  });
}
