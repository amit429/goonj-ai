"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { signUpAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { initialFormState } from "@/lib/validation/auth";
import { FormField } from "./form-field";

export function SignUpForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signUpAction, initialFormState);
  const errors = state.fieldErrors ?? {};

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
      <FormField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        error={errors.password}
        required
      />

      {state.message && (
        <p role="alert" className="rounded-xl bg-destructive-soft px-4 py-3 text-sm text-destructive">
          {state.message}
        </p>
      )}

      <Button type="submit" size="xl" className="w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />}
        Create account
      </Button>
    </form>
  );
}
