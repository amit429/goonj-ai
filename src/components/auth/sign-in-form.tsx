"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { signInAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { initialFormState } from "@/lib/validation/auth";
import { FormField } from "./form-field";
import { ExistingAccountNotice } from "./existing-account";
import { PasswordField } from "./password-field";

export function SignInForm({ next, email = "", googleEnabled = false }: { next: string; email?: string; googleEnabled?: boolean }) {
  const [state, action, pending] = useActionState(signInAction, initialFormState);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={action} noValidate className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <FormField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="kabir@gmail.com"
        defaultValue={state.values?.email ?? email}
        error={errors.email}
        required
      />
      <PasswordField mode="login" autoComplete="current-password" error={errors.password} />

      {state.existing && state.existing.google && !state.existing.password ? (
        <ExistingAccountNotice mode="login" existing={state.existing} next={next} googleEnabled={googleEnabled} />
      ) : state.message && (
        <p role="alert" className="rounded-xl bg-destructive-soft px-4 py-3 text-sm text-destructive">
          {state.message}
        </p>
      )}

      <Button type="submit" size="xl" className="w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />}
        Sign in
      </Button>
    </form>
  );
}
