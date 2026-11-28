"use client";

import { usePathname } from "next/navigation";
import { Check } from "lucide-react";
import { ONBOARDING_STEPS } from "@/lib/onboarding/catalogue";
import { cn } from "@/lib/utils";

/** "✓ Account  2 Instagram  3 Read profile …" — the pills at the top of every step. */
export function OnboardingStepper() {
  const pathname = usePathname();
  const current = Math.max(1, ONBOARDING_STEPS.findIndex((s) => pathname.endsWith(`/${s.id}`)));

  return (
    <ol className="flex flex-wrap items-center gap-1.5" aria-label="Onboarding progress">
      {ONBOARDING_STEPS.map((step, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li
            key={step.id}
            aria-current={active ? "step" : undefined}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium",
              done && "bg-lime-soft text-[#3f5a00]",
              active && "bg-ink text-white",
              !done && !active && "bg-white text-muted-foreground",
              !active && "max-sm:hidden",
            )}
          >
            {done ? <Check className="size-3.5" strokeWidth={2.5} /> : <span>{i + 1}</span>}
            {step.label}
          </li>
        );
      })}
    </ol>
  );
}
