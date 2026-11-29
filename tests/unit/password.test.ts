import { describe, expect, it } from "vitest";
import { signUpSchema } from "@/lib/validation/auth";
import { checkPassword, missingSentence } from "@/lib/validation/password";

describe("password rules", () => {
  it("accepts a password with 10+ characters, lower, capital, digit and symbol", () => {
    expect(checkPassword("Kabir#12345").allMet).toBe(true);
    expect(missingSentence("Strong-Pass#2026")).toBeNull();
  });

  it("names exactly what is missing", () => {
    expect(checkPassword("kabir").missing).toEqual(["At least 10 characters", "A capital letter (A–Z)", "A digit (0–9)", "A symbol, like ! @ # $ % & *"]);
    expect(checkPassword("Kabir12345").missing).toEqual(["A symbol, like ! @ # $ % & *"]);
    expect(checkPassword("kabir#12345").missing).toEqual(["A capital letter (A–Z)"]);
    expect(checkPassword("KABIR#12345").missing).toEqual(["A lowercase letter (a–z)"]);
    expect(checkPassword("Kabir#abcde").missing).toEqual(["A digit (0–9)"]);
    expect(checkPassword("Kabir #12345").missing).toEqual(["No spaces"]);
  });

  it("an empty box has nothing done", () => {
    expect(checkPassword("").met).toBe(0);
  });

  it("counts characters, not bytes, and nine is not ten", () => {
    expect(checkPassword("Aa1!aaaaa").rules.find((r) => r.id === "length")!.met).toBe(false);
    expect(checkPassword("Aa1!aaaaaa").rules.find((r) => r.id === "length")!.met).toBe(true);
    expect(checkPassword("Äa1!ääääää").allMet).toBe(true);
  });

  it("the server schema refuses a weak password and says what it needs", () => {
    const weak = signUpSchema.safeParse({ name: "Riya", email: "r@x.com", password: "password123" });
    expect(weak.success).toBe(false);
    if (!weak.success) expect(weak.error.issues[0].message).toMatch(/still needs: a capital letter.*a symbol/);
    expect(signUpSchema.safeParse({ name: "Riya", email: "r@x.com", password: "Strong-Pass#2026" }).success).toBe(true);
    expect(signUpSchema.safeParse({ name: "Riya", email: "r@x.com", password: `Aa1!${"x".repeat(130)}` }).success).toBe(false);
  });
});
