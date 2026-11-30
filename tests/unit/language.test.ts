import { describe, expect, it } from "vitest";
import { DEFAULT_LANGUAGE, LANGUAGES, isLanguageId, languageOf, languageRule } from "@/lib/language";

describe("languages", () => {
  it("has unique ids and a speech locale for each", () => {
    expect(new Set(LANGUAGES.map((l) => l.id)).size).toBe(LANGUAGES.length);
    for (const l of LANGUAGES) expect(l.locale).toMatch(/^[a-z]{2}-IN$/);
  });

  it("falls back to Hinglish for an unknown or missing id", () => {
    expect(DEFAULT_LANGUAGE).toBe("hinglish");
    expect(languageOf(undefined).id).toBe("hinglish");
    expect(languageOf("klingon").id).toBe("hinglish");
    expect(languageOf("tamil").locale).toBe("ta-IN");
  });

  it("accepts only known ids", () => {
    expect(isLanguageId("english")).toBe(true);
    expect(isLanguageId("klingon")).toBe(false);
    expect(isLanguageId(42)).toBe(false);
  });

  it("tells the model what to write in, and what to leave alone", () => {
    expect(languageRule("hindi")).toContain("Devanagari");
    expect(languageRule("english")).toContain("English");
    expect(languageRule("hinglish")).toContain("Roman script");
    expect(languageRule("english")).toMatch(/enum values|@handles/);
  });
});
