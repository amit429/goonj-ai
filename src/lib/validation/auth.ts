import { z } from "zod";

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
    .min(8, "Use at least 8 characters")
    .max(128, "Use at most 128 characters"),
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
  fieldErrors?: Partial<Record<string, string>>;
  values?: Record<string, string>;
};

export const initialFormState: FormState = { ok: false };
