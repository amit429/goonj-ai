import type { Metadata } from "next";
import { Landing } from "@/components/landing/landing";
import { getCurrentUser } from "@/server/session";

export const metadata: Metadata = {
  title: { absolute: "Goonj — Know what's working. Plan what's next. All with your voice." },
  description:
    "The voice-first social media manager for India's creators. Talk in Hindi, English or Hinglish: Goonj reads your page, researches your niche, writes your scripts and runs your brand deals and calendar.",
};

export default async function LandingPage() {
  const user = await getCurrentUser();
  return <Landing signedIn={!!user} />;
}
