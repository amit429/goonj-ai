/**
 * Turns whatever the user typed or said into an Instagram username:
 * "@kabir.onthego", "instagram.com/kabir.onthego/?hl=en",
 * "https://www.instagram.com/reel/C9x…" (not a profile → null),
 * or speech like "kabir dot on the go".
 */

const USERNAME = /^[a-z0-9._]{1,30}$/;
const RESERVED_PATHS = new Set(["p", "reel", "reels", "tv", "stories", "explore", "accounts", "direct"]);

export function isValidUsername(value: string): boolean {
  return USERNAME.test(value) && !value.startsWith(".") && !value.endsWith(".") && !value.includes("..");
}

/** Spoken forms: "dot" → ".", "underscore" → "_", spaces dropped. */
export function normaliseSpokenHandle(text: string): string {
  return text
    .toLowerCase()
    .replace(/\b(at the rate|at)\b\s*/g, "")
    .replace(/\s*\b(dot|point)\b\s*/g, ".")
    .replace(/\s*\b(underscore|under score)\b\s*/g, "_")
    .replace(/[\s@]+/g, "");
}

export type ParsedHandle =
  | { ok: true; username: string }
  | { ok: false; reason: "empty" | "post_link" | "invalid"; suggestion?: string };

export function parseHandle(input: string): ParsedHandle {
  const raw = input.trim();
  if (!raw) return { ok: false, reason: "empty" };

  // Profile links: instagram.com/<username>[/...]
  const link = raw.match(/(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/([^/?#\s]+)/i);
  if (link) {
    const segment = link[1].toLowerCase();
    if (RESERVED_PATHS.has(segment)) return { ok: false, reason: "post_link" };
    return isValidUsername(segment) ? { ok: true, username: segment } : { ok: false, reason: "invalid" };
  }

  const candidate = raw.replace(/^@/, "").toLowerCase();
  if (isValidUsername(candidate)) return { ok: true, username: candidate };

  // Typed with spaces ("kabir on the go") or spoken ("kabir dot on the go").
  const spoken = normaliseSpokenHandle(raw);
  if (isValidUsername(spoken)) {
    // "kabir dot onthego" is clearly a spoken handle; "kabir on the go" might not be.
    const saidPunctuation = /\b(dot|point|underscore)\b/i.test(raw);
    return raw.includes(" ") && !saidPunctuation
      ? { ok: false, reason: "invalid", suggestion: spoken }
      : { ok: true, username: spoken };
  }
  return { ok: false, reason: "invalid" };
}

export function handleError(parsed: Extract<ParsedHandle, { ok: false }>): string {
  switch (parsed.reason) {
    case "empty":
      return "Enter your Instagram handle or profile link.";
    case "post_link":
      return "That's a link to a post. Paste your profile link or handle instead.";
    default:
      return parsed.suggestion
        ? `Handles can't have spaces. Did you mean @${parsed.suggestion}?`
        : "That doesn't look like an Instagram handle.";
  }
}
