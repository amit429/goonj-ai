import { z } from "zod";
import { PASSWORD_MAX, missingSentence } from "./password";

/** Shared by the forms (instant feedback) and the server actions (the real check). */

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Enter your email")
  .email("That doesn't look like an email address");

export const signUpSchema = z.object({
  name: z.string().trim().min(2, "Tell us your name").max(80, "That's a bit long"),
  email,
  password: z
    .string()
    .max(PASSWORD_MAX, `Use at most ${PASSWORD_MAX} characters`)
    .superRefine((value, ctx) => {
      const missing = missingSentence(value);
      if (missing) ctx.addIssue({ code: "custom", message: missing });
    }),
});

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password"),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;

/** What a server action hands back to its form. */
export type FormState = {
  ok: boolean;
  message?: string;
  /** Set when the email already has an account: how it signs in, so the form can point there. */
  existing?: { email: string; google: boolean; password: boolean };
  fieldErrors?: Partial<Record<string, string>>;
  values?: Record<string, string>;
};

export const initialFormState: FormState = { ok: false };
