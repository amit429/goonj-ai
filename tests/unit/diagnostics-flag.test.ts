import { describe, expect, it } from "vitest";
import { diagnosticsEnabled } from "@/lib/diagnostics-flag";

describe("diagnosticsEnabled", () => {
  it("is on for local development and tests", () => {
    expect(diagnosticsEnabled(undefined, "development", undefined)).toBe(true);
    expect(diagnosticsEnabled("", "test", undefined)).toBe(true);
  });

  it("is off in a production build and on every Vercel deployment", () => {
    expect(diagnosticsEnabled(undefined, "production", undefined)).toBe(false);
    expect(diagnosticsEnabled(undefined, "production", "production")).toBe(false);
    expect(diagnosticsEnabled(undefined, "production", "preview")).toBe(false);
    expect(diagnosticsEnabled(undefined, "development", "development")).toBe(false);
  });

  it("an explicit setting wins either way", () => {
    expect(diagnosticsEnabled("false", "development", undefined)).toBe(false);
    expect(diagnosticsEnabled("0", "development", undefined)).toBe(false);
    expect(diagnosticsEnabled("true", "production", undefined)).toBe(true);
    expect(diagnosticsEnabled(" ON ", "production", "production")).toBe(true);
  });
});
