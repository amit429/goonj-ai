"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { authClient } from "@/lib/auth-client";

export function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden fill="currentColor">
      <path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9a4.8 4.8 0 0 0-3.8-2c-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9a5 5 0 0 0-4.2 2.6c-1.8 3.1-.5 7.7 1.3 10.2.8 1.2 1.8 2.6 3.1 2.5 1.3 0 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.4a10 10 0 0 0 1.4-2.8 4.3 4.3 0 0 1-2.1-4.2ZM13.9 5a4.4 4.4 0 0 0 1-3.2 4.5 4.5 0 0 0-2.9 1.5 4.2 4.2 0 0 0-1.1 3.1A3.7 3.7 0 0 0 13.9 5Z" />
    </svg>
  );
}

/** A provider button that's visible but switched off, with the reason on hover. */
function UnavailableProvider({ label, icon, reason }: { label: string; icon: React.ReactNode; reason: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* span wrapper: disabled buttons don't fire pointer events for the tooltip */}
        <span tabIndex={0} className="block rounded-xl">
          <Button variant="outline" size="xl" className="w-full" disabled>
            {icon}
            {label}
            <span className="ml-1 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              Soon
            </span>
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent>{reason}</TooltipContent>
    </Tooltip>
  );
}

export function SocialSignIn({ googleEnabled, next }: { googleEnabled: boolean; next: string }) {
  const [pending, setPending] = useState(false);

  async function continueWithGoogle() {
    setPending(true);
    const { error } = await authClient.signIn.social({ provider: "google", callbackURL: next });
    if (error) {
      setPending(false);
      toast.error(error.message ?? "Couldn't reach Google. Try again.");
    }
  }

  return (
    <div className="space-y-3">
      {googleEnabled ? (
        <Button variant="outline" size="xl" className="w-full" onClick={continueWithGoogle} disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <GoogleMark />}
          Continue with Google
        </Button>
      ) : (
        <UnavailableProvider
          label="Continue with Google"
          icon={<GoogleMark />}
          reason="Google sign-in isn't set up on this server (GOOGLE_CLIENT_ID not set)."
        />
      )}
      <UnavailableProvider
        label="Continue with Apple"
        icon={<AppleMark />}
        reason="Apple sign-in is coming soon."
      />
    </div>
  );
}
