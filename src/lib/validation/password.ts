/**
 * What a new password must have. One list, used by the forms (to show what is filled and
 * what is still missing as you type) and by the server (the real check).
 */
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

export type PasswordRule = { id: string; label: string; test: (password: string) => boolean };

export const PASSWORD_RULES: PasswordRule[] = [
  { id: "length", label: `At least ${PASSWORD_MIN} characters`, test: (p) => [...p].length >= PASSWORD_MIN },
  { id: "lower", label: "A lowercase letter (a–z)", test: (p) => /\p{Ll}/u.test(p) },
  { id: "upper", label: "A capital letter (A–Z)", test: (p) => /\p{Lu}/u.test(p) },
  { id: "digit", label: "A digit (0–9)", test: (p) => /\p{Nd}/u.test(p) },
  { id: "symbol", label: "A symbol, like ! @ # $ % & *", test: (p) => /[^\p{L}\p{N}\s]/u.test(p) },
  { id: "spaces", label: "No spaces", test: (p) => !/\s/.test(p) },
];

export type PasswordCheck = {
  rules: { id: string; label: string; met: boolean }[];
  met: number;
  allMet: boolean;
  missing: string[];
};

export function checkPassword(password: string): PasswordCheck {
  // Nothing typed yet: nothing is done (an empty box has no spaces, but that is not progress).
  const rules = PASSWORD_RULES.map((r) => ({ id: r.id, label: r.label, met: password !== "" && r.test(password) }));
  const met = rules.filter((r) => r.met).length;
  return { rules, met, allMet: met === rules.length, missing: rules.filter((r) => !r.met).map((r) => r.label) };
}

/** One sentence for the server to hand back: "Your password still needs: …". */
export function missingSentence(password: string): string | null {
  const { allMet, missing } = checkPassword(password);
  if (allMet) return null;
  return `Your password still needs: ${missing.map((m) => m.charAt(0).toLowerCase() + m.slice(1)).join("; ")}.`;
}
