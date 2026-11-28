import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ReadProfileStep } from "@/components/onboarding/read-profile-step";
import type { FirstRead } from "@/lib/onboarding/schemas";
import { guardStep } from "@/server/onboarding/service";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Reading your profile" };

export default async function ReadProfilePage() {
  const user = await requireUser();
  const profile = await guardStep(user.id, "profile");
  const account = profile.ownAccount;
  if (!account) redirect("/onboarding/instagram");

  return (
    <ReadProfileStep
      account={{
        username: account.username,
        fullName: account.fullName,
        followers: account.followers,
        mediaCount: account.mediaCount,
        source: account.source,
      }}
      initialRead={(profile.firstRead as FirstRead | null) ?? null}
    />
  );
}
