"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { GoogleMark } from "./social-sign-in";

type Existing = { email: string; google: boolean; password: boolean };

/** "This email already has an account": sign in instead, with Google if that is how it was made. */
export function ExistingAccountNotice({ existing, next, googleEnabled, mode = "signup" }: { existing: Existing; next: string; googleEnabled: boolean; mode?: "signup" | "login" }) {
  const [pending, setPending] = useState(false);
  const google = async () => {
    setPending(true);
    const { error } = await authClient.signIn.social({ provider: "google", callbackURL: next });
    if (error) { setPending(false); toast.error(error.message ?? "Couldn't reach Google. Try again."); }
  };
  const loginHref = `/login?email=${encodeURIComponent(existing.email)}${next !== "/home" ? `&next=${encodeURIComponent(next)}` : ""}`;
  const googleOnly = existing.google && !existing.password;

  return (
    <div role="alert" className="rounded-2xl border border-violet/25 bg-violet-soft/60 p-4">
      <p className="flex items-start gap-2.5 text-[15px] text-ink">
        <UserCheck className="mt-0.5 size-5 shrink-0 text-violet" />
        <span>
          {mode === "login" ? (
            <><span className="font-semibold">{existing.email} signs in with Google.</span> It doesn&rsquo;t have a password.</>
          ) : (
            <><span className="font-semibold">An account with {existing.email} already exists.</span>{" "}
            {googleOnly ? "It was created with Google, so sign in with Google." : existing.google ? "Sign in with your password or with Google." : "Sign in instead."}</>
          )}
        </span>
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        {existing.google && googleEnabled && (
          <button type="button" onClick={google} disabled={pending} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-white px-4 text-sm font-semibold text-ink hover:bg-accent disabled:opacity-60">
            {pending ? <Loader2 className="size-4 animate-spin" /> : <GoogleMark />}Continue with Google
          </button>
        )}
        {mode === "signup" && (!googleOnly || !googleEnabled) && (
          <Link href={loginHref} className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-ink px-4 text-sm font-semibold text-white">Sign in instead</Link>
        )}
      </div>
    </div>
  );
}
