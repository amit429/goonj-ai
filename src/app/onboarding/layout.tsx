import { redirect } from "next/navigation";
import { signOutAction } from "@/actions/auth";
import { Logo } from "@/components/brand/logo";
import { OnboardingStepper } from "@/components/onboarding/stepper";
import { isOnboarded } from "@/server/onboarding/service";
import { requireUser } from "@/server/session";

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (await isOnboarded(user.id)) redirect("/home");

  return (
    <div className="min-h-dvh px-4 pb-10 sm:px-8 lg:px-12">
      <header className="mx-auto flex max-w-7xl items-center justify-between gap-4 py-5">
        <Logo />
        <div className="flex items-center gap-4">
          <OnboardingStepper />
          <form action={signOutAction}>
            <button type="submit" className="text-sm text-muted-foreground hover:text-ink">
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-7xl">{children}</main>
    </div>
  );
}
