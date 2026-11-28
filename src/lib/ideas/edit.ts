import { type EditTarget, type ScriptBody, hashtagsClean } from "./types";

export function currentValue(body: ScriptBody, t: EditTarget): string {
  switch (t.field) {
    case "hook": return body.hook;
    case "caption": return body.caption;
    case "keywords": return body.keywords.join(", ");
    case "hashtags": return body.hashtags.join(" ");
    case "beat": return body.beats[t.index]?.say ?? "";
    case "onScreen": return body.beats[t.index]?.onScreen ?? "";
    case "shot": return body.shotList[t.index] ?? "";
  }
}

/** Applies a chosen value to one part, leaving every other part byte-for-byte unchanged. */
export function applyEdit(body: ScriptBody, t: EditTarget, value: string | string[]): ScriptBody {
  const text = Array.isArray(value) ? value.join(" ") : value;
  switch (t.field) {
    case "hook": return { ...body, hook: text, beats: body.beats.map((b, i) => (i === 0 ? { ...b, say: text } : b)) };
    case "caption": return { ...body, caption: text };
    case "keywords": return { ...body, keywords: Array.isArray(value) ? value : text.split(",").map((s) => s.trim()).filter(Boolean) };
    case "hashtags": return { ...body, hashtags: hashtagsClean(Array.isArray(value) ? value : text.split(/[\s,]+/)) };
    case "beat": return { ...body, hook: t.index === 0 ? text : body.hook, beats: body.beats.map((b, i) => (i === t.index ? { ...b, say: text } : b)) };
    case "onScreen": return { ...body, beats: body.beats.map((b, i) => (i === t.index ? { ...b, onScreen: text } : b)) };
    case "shot": return { ...body, shotList: body.shotList.map((s, i) => (i === t.index ? text : s)) };
  }
}

