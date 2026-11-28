import type { Metadata } from "next";
import { VoiceStep } from "@/components/onboarding/voice-step";
import { capabilities } from "@/server/capabilities";
import { topReelsByViews } from "@/server/insights/queries";
import { guardStep } from "@/server/onboarding/service";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Now just talk" };

export default async function VoiceStepPage() {
  const user = await requireUser();
  const profile = await guardStep(user.id, "voice");
  const topReels = profile.ownAccountId
    ? await topReelsByViews(profile.ownAccountId, { days: 30, limit: 3 })
    : [];

  return <VoiceStep engine={capabilities.speech} topReels={topReels} />;
}
