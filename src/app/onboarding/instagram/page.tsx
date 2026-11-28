import type { Metadata } from "next";
import { InstagramStep } from "@/components/onboarding/instagram-step";
import { capabilities } from "@/server/capabilities";
import { SAMPLE_OWN_ACCOUNTS } from "@/server/instagram";
import { guardStep } from "@/server/onboarding/service";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Your Instagram" };

export default async function InstagramStepPage() {
  const user = await requireUser();
  const profile = await guardStep(user.id, "instagram");

  return (
    <InstagramStep
      engine={capabilities.speech}
      liveLookup={capabilities.instagram === "hiker"}
      sampleHandles={SAMPLE_OWN_ACCOUNTS}
      initialHandle={profile.ownAccount?.username ?? null}
    />
  );
}
