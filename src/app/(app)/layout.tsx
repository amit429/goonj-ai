import { AskProvider } from "@/components/ask/ask-provider";
import { VoiceTargetProvider } from "@/components/voice/voice-target";
import { VoiceBar } from "@/components/voice/voice-bar";
import { MobileVoiceSheet } from "@/components/voice/mobile-voice-sheet";
import { LanguageProvider } from "@/components/language/language-provider";
import { ShellProvider } from "@/components/shell/shell-context";
import { MobileHeader, MobileTabs } from "@/components/shell/mobile-nav";
import { MotionProvider } from "@/components/motion/motion-provider";
import { NavProgress } from "@/components/motion/nav-progress";
import { Sidebar } from "@/components/shell/sidebar";
import type { ShellUser } from "@/components/shell/user-menu";
import { capabilities } from "@/server/capabilities";
import { env } from "@/server/env";
import { isOnboarded } from "@/server/onboarding/service";
import { requireUser } from "@/server/session";
import { redirect } from "next/navigation";

/**
 * Workspace shell: sidebar on desktop (>= 1024px), top bar and bottom tabs on
 * phones. Every page inside needs a signed-in user.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // Checked against the database, not the cached session, so finishing
  // onboarding takes effect immediately.
  if (!(await isOnboarded(user.id))) redirect("/onboarding");
  const shellUser: ShellUser = { name: user.name, email: user.email, isDemo: user.isDemo };

  return (
    <MotionProvider>
    <LanguageProvider initial={user.preferredLang}>
    <ShellProvider value={{ user: shellUser, diagnostics: env.DIAGNOSTICS_ENABLED }}>
    <AskProvider>
    <VoiceTargetProvider>
    <NavProgress />
    <div className="min-h-dvh lg:flex lg:gap-4 lg:p-3 print:block print:p-0">
      <div className="hidden lg:block print:hidden">
        <Sidebar user={shellUser} diagnostics={env.DIAGNOSTICS_ENABLED} />
      </div>
      <MobileHeader />
      <main className="min-w-0 flex-1 px-4 pb-32 pt-2 lg:px-2 lg:pb-8 lg:pt-1 print:p-0">{children}</main>
      <MobileTabs />
      <VoiceBar engine={capabilities.speech} dictionary={[]} />
      <MobileVoiceSheet engine={capabilities.speech} dictionary={[]} />
    </div>
    </VoiceTargetProvider>
    </AskProvider>
    </ShellProvider>
    </LanguageProvider>
    </MotionProvider>
  );
}
