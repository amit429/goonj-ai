/**
 * Instagram's post code (the "DOlLET8DOFS" in a link) is its numeric media id
 * written in base 64. Decoding it gives the exact id with no network call.
 *
 * This matters because media ids are 19 digits and JavaScript numbers only
 * hold about 16 exactly: a `pk` read from JSON is silently rounded, and a
 * rounded id asks Instagram for a post that doesn't exist.
 */
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** The exact numeric media id for a post code, or null when the code isn't a plain one. */
export function mediaIdFromShortcode(code: string): string | null {
  // Posts from private-style accounts use a longer code that is not a plain id.
  if (code.length < 5 || code.length > 11) return null;
  let id = BigInt(0);
  for (const ch of code) {
    const digit = ALPHABET.indexOf(ch);
    if (digit < 0) return null;
    id = id * BigInt(64) + BigInt(digit);
  }
  return id.toString();
}

/** True when a numeric id string has clearly lost digits to rounding (JavaScript can't hold it exactly). */
export const isUnsafeId = (id: string) => /^\d{17,}$/.test(id) && !Number.isSafeInteger(Number(id));
