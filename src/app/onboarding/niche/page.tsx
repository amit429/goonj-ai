import type { Metadata } from "next";
import { NicheStep } from "@/components/onboarding/niche-step";
import { nicheChoicesSchema, pillarsSchema, type FirstRead } from "@/lib/onboarding/schemas";
import { capabilities } from "@/server/capabilities";
import { guardStep } from "@/server/onboarding/service";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Your niche" };

export default async function NichePage() {
  const user = await requireUser();
  const profile = await guardStep(user.id, "niche");
  const read = profile.firstRead as FirstRead | null;

  const saved = nicheChoicesSchema.safeParse(profile.niches);
  const suggested = read?.suggestedNiches ?? [];
  const savedPillars = pillarsSchema.safeParse(profile.pillars);
  // First visit: pre-fill from the first read (the last suggestion starts unticked).
  const pillars =
    savedPillars.success && savedPillars.data.length
      ? savedPillars.data
      : (read?.pillars ?? []).map((label, i, all) => ({ label, selected: all.length < 5 || i < all.length - 1 }));

  return (
    <NicheStep
      engine={capabilities.speech}
      initialNiches={saved.success && saved.data.length ? saved.data : suggested}
      suggestedIds={suggested.map((n) => n.id)}
      initialPillars={pillars}
    />
  );
}
