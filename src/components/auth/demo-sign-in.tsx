"use client";

import { useActionState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { demoSignInAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { initialFormState } from "@/lib/validation/auth";
import { DEMO_ACCOUNT } from "@/lib/demo";

/** "Try the demo" — signs in as the sample creator with one click, no keys needed. */
export function DemoSignIn() {
  const [state, action, pending] = useActionState(demoSignInAction, initialFormState);

  return (
    <form action={action} className="space-y-2">
      <Button type="submit" variant="lime" size="xl" className="w-full" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Sparkles />}
        Try the demo — no sign-up
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        Opens @{DEMO_ACCOUNT.handle}, a sample travel creator, with sample data.
      </p>
      {state.message && (
        <p role="alert" className="text-center text-sm text-destructive">
          {state.message}
        </p>
      )}
    </form>
  );
}
