import { describe, expect, it } from "vitest";
import { describeProviderError, isPausedCode, ProviderError, type ProviderErrorCode } from "@/lib/instagram/types";
import { describeStageError } from "@/lib/linklab/errors";

const CODES: ProviderErrorCode[] = ["NOT_FOUND", "PRIVATE", "UNAUTHORIZED", "OUT_OF_BALANCE", "RATE_LIMITED", "TIMEOUT", "UNAVAILABLE", "UPSTREAM"];

describe("what a visitor is told when Instagram lookups fail", () => {
  it("never names the vendor, a key or an env var", () => {
    for (const code of CODES) expect(describeProviderError(code)).not.toMatch(/hiker|api[ _]?key|_KEY|balance|HTTP/i);
  });

  it("says an empty balance or a rejected key is a pause, and points at the samples", () => {
    for (const code of ["OUT_OF_BALANCE", "UNAUTHORIZED"] as const) {
      expect(describeProviderError(code)).toMatch(/taking a break/);
      expect(describeProviderError(code)).toMatch(/sample/);
    }
  });

  it("treats a paused or switched-off lookup as one the samples can answer", () => {
    expect(isPausedCode("OUT_OF_BALANCE")).toBe(true);
    expect(isPausedCode("UNAUTHORIZED")).toBe(true);
    expect(isPausedCode("UNAVAILABLE")).toBe(true);
    expect(isPausedCode("NOT_FOUND")).toBe(false);
    expect(isPausedCode(undefined)).toBe(false);
  });
});

describe("a failed Link Lab step", () => {
  it("keeps the code for the screen, and the technical detail for Diagnostics only", () => {
    const err = new ProviderError("OUT_OF_BALANCE", "HikerAPI /v2/media → HTTP 402", { status: 402, endpoint: "/v2/media/by/code", detail: "Insufficient balance" });
    const r = describeStageError("media", err);
    expect(r.code).toBe("OUT_OF_BALANCE");
    expect(r.note).not.toMatch(/hiker|balance|402/i);
    expect(r.detail).toContain("HTTP 402");
  });
});
