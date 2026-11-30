"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { checkEmailAction, signUpAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { type FormState, initialFormState } from "@/lib/validation/auth";
import { FormField } from "./form-field";
import { ExistingAccountNotice } from "./existing-account";
import { PasswordField } from "./password-field";

export function SignUpForm({ next, googleEnabled }: { next: string; googleEnabled: boolean }) {
  const [state, action, pending] = useActionState(signUpAction, initialFormState);
  const errors = state.fieldErrors ?? {};
  const [strong, setStrong] = useState(false);
  // Checked as soon as the email is filled in, and again by the server on submit.
  const [checked, setChecked] = useState<{ for: string; existing: FormState["existing"] | null } | null>(null);
  const [typed, setTyped] = useState(state.values?.email ?? "");
  const asked = useRef("");
  const check = async (email: string) => {
    const e = email.trim().toLowerCase();
    if (!e.includes("@") || asked.current === e) return;
    asked.current = e;
    const existing = await checkEmailAction(e);
    setChecked({ for: e, existing });
  };
  const fromServer = state.existing && state.existing.email.toLowerCase() === typed.trim().toLowerCase() ? state.existing : null;
  const fromCheck = checked && checked.for === typed.trim().toLowerCase() ? checked.existing : null;
  const existing = fromServer ?? fromCheck ?? null;
  useEffect(() => {
    if (state.values?.email) asked.current = state.values.email.trim().toLowerCase();
  }, [state.values?.email]);

  return (
    <form action={action} noValidate className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <FormField
        label="Your name"
        name="name"
        autoComplete="name"
        placeholder="Kabir Sethi"
        defaultValue={state.values?.name}
        error={errors.name}
        required
      />
      <FormField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="kabir@gmail.com"
        defaultValue={state.values?.email}
        error={existing ? undefined : errors.email}
        aria-invalid={existing ? true : undefined}
        onChange={(e) => setTyped(e.target.value)}
        onBlur={(e) => void check(e.target.value)}
        required
      />
      {existing && <ExistingAccountNotice existing={existing} next={next} googleEnabled={googleEnabled} />}
      <PasswordField mode="create" autoComplete="new-password" placeholder="Create a strong password" error={errors.password} onValidChange={setStrong} />

      {state.message && (
        <p role="alert" className="rounded-xl bg-destructive-soft px-4 py-3 text-sm text-destructive">
          {state.message}
        </p>
      )}

      <Button type="submit" size="xl" className="w-full" disabled={pending || !strong || !!existing} title={existing ? "This email already has an account" : strong ? undefined : "Fill in everything on the list above first"}>
        {pending && <Loader2 className="animate-spin" />}
        Create account
      </Button>
    </form>
  );
}
