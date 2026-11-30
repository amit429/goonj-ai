"use client";

import { MotionConfig } from "motion/react";
import { Bento } from "./bento";
import { ComingNext, FinalCta, Footer, PhoneSection, Trust } from "./closing";
import { HowItWorks } from "./flow";
import { Hero, Nav } from "./hero";
import { Showcase } from "./showcase";
import { Problem, SpokenMarquee } from "./story";

/** The public landing page. Every animation follows the visitor's "reduce motion" setting. */
export function Landing({ signedIn }: { signedIn: boolean }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh overflow-x-clip bg-canvas">
        <Nav signedIn={signedIn} />
        <main>
          <Hero signedIn={signedIn} />
          <SpokenMarquee />
          <Problem />
          <HowItWorks />
          <Showcase />
          <Bento />
          <PhoneSection />
          <Trust />
          <ComingNext />
          <FinalCta signedIn={signedIn} />
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
}
