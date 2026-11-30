"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAPIError } from "better-auth/api";
import { z } from "zod";
import { auth } from "@/server/auth";
import { existingAccount } from "@/server/auth-lookup";
import { env } from "@/server/env";
import { DEMO_ACCOUNT } from "@/lib/demo";
import { safeNextPath } from "@/lib/navigation";
import { signInSchema, signUpSchema, type FormState } from "@/lib/validation/auth";

/** Turns zod issues into one message per field. */
function fieldErrorsOf(error: z.ZodError): FormState["fieldErrors"] {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

/** Friendly copy for the auth errors a user can actually hit. */
function messageForAuthError(error: unknown): string {
  if (isAPIError(error)) {
    const code = (error.body as { code?: string } | undefined)?.code;
    switch (code) {
      case "USER_ALREADY_EXISTS":
      case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
        return "An account with this email already exists. Try signing in.";
      case "INVALID_EMAIL_OR_PASSWORD":
        return "That email and password don't match.";
      case "PASSWORD_TOO_SHORT":
        return "Use at least 10 characters for your password.";
    }
    if (error.status === "TOO_MANY_REQUESTS") {
      return "Too many attempts. Wait a minute and try again.";
    }
  }
  console.error("[auth] unexpected error", error);
  return "Something went wrong on our side. Please try again.";
}

export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
  };
  // An email that already has an account (by password or by Google) is told so, with a way to sign in.
  const existing = values.email.trim() ? await existingAccount(values.email) : null;
  if (existing) {
    return { ok: false, existing, values, fieldErrors: { email: "An account with this email already exists." } };
  }

  const parsed = signUpSchema.safeParse({ ...values, password: formData.get("password") });
  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values };
  }

  try {
    await auth.api.signUpEmail({ body: parsed.data, headers: await headers() });
  } catch (error) {
    // Two sign-ups racing for one email: the second one lands here.
    const raced = await existingAccount(parsed.data.email);
    if (raced) return { ok: false, existing: raced, values, fieldErrors: { email: "An account with this email already exists." } };
    return { ok: false, message: messageForAuthError(error), values };
  }

  redirect(safeNextPath(formData.get("next")));
}

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { email: String(formData.get("email") ?? "") };
  const parsed = signInSchema.safeParse({ ...values, password: formData.get("password") });
  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values };
  }

  try {
    await auth.api.signInEmail({ body: parsed.data, headers: await headers() });
  } catch (error) {
    // An account made with Google has no password: say so, instead of "don't match".
    const existing = await existingAccount(parsed.data.email);
    if (existing && existing.google && !existing.password) {
      return { ok: false, existing, values, message: "This email signs in with Google. Use “Continue with Google” instead." };
    }
    return { ok: false, message: messageForAuthError(error), values };
  }

  redirect(safeNextPath(formData.get("next")));
}

/** One click into the sample creator's workspace — the judges' path. */
export async function demoSignInAction(): Promise<FormState> {
  if (!env.DEMO_LOGIN_ENABLED) {
    return { ok: false, message: "The demo account is turned off on this server." };
  }

  try {
    await auth.api.signInEmail({
      body: { email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password },
      headers: await headers(),
    });
  } catch (error) {
    if (isAPIError(error)) {
      return {
        ok: false,
        message: "The demo account isn't set up yet. Run the database seed (pnpm db:seed).",
      };
    }
    return { ok: false, message: messageForAuthError(error) };
  }

  redirect("/home");
}

export async function signOutAction() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/login");
}

/** While typing on the sign-up form: does this email already have an account, and how does it sign in? */
export async function checkEmailAction(email: string): Promise<FormState["existing"] | null> {
  const parsed = z.string().trim().email().max(254).safeParse(email);
  if (!parsed.success) return null;
  return existingAccount(parsed.data);
}

