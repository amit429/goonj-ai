import { redirect } from "next/navigation";
import { getCreatorProfile, stepPath } from "@/server/onboarding/service";
import { requireUser } from "@/server/session";

/** /onboarding → wherever the user left off. */
export default async function OnboardingIndex() {
  const user = await requireUser();
  const profile = await getCreatorProfile(user.id);
  redirect(stepPath(profile.onboardingStep));
}
