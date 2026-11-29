"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAPIError } from "better-auth/api";
import { z } from "zod";
import { auth } from "@/server/auth";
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
  const parsed = signUpSchema.safeParse({ ...values, password: formData.get("password") });
  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values };
  }

  try {
    await auth.api.signUpEmail({ body: parsed.data, headers: await headers() });
  } catch (error) {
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
