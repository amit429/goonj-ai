"use client";

import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { signUpAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { initialFormState } from "@/lib/validation/auth";
import { FormField } from "./form-field";
import { PasswordField } from "./password-field";

export function SignUpForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signUpAction, initialFormState);
  const errors = state.fieldErrors ?? {};
  const [strong, setStrong] = useState(false);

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
        error={errors.email}
        required
      />
      <PasswordField mode="create" autoComplete="new-password" placeholder="Create a strong password" error={errors.password} onValidChange={setStrong} />

      {state.message && (
        <p role="alert" className="rounded-xl bg-destructive-soft px-4 py-3 text-sm text-destructive">
          {state.message}
        </p>
      )}

      <Button type="submit" size="xl" className="w-full" disabled={pending || !strong} title={strong ? undefined : "Fill in everything on the list above first"}>
        {pending && <Loader2 className="animate-spin" />}
        Create account
      </Button>
    </form>
  );
}
