"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { BarChart3, Building2, Check, CheckCircle2, Compass, Globe2, Languages, Lock, LogIn, Mic, MonitorPlay, PlugZap, Radar, ShieldCheck, Store } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { useIsPhone } from "@/hooks/use-is-phone";
import { cn } from "@/lib/utils";
import { DemoButton } from "./hero";
import { BlurText, EASE, Pill, Reveal, SectionHead, Tile } from "./kit";

function Phone({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <div className={cn("relative rounded-[44px] bg-[#1a1b22] p-2.5 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.8)] ring-1 ring-white/10", className)}>
      <div className="relative aspect-[390/844] overflow-hidden rounded-[36px] bg-white">
        <Image src={src} alt={alt} fill sizes="300px" className="object-cover object-top" />
      </div>
      <span aria-hidden className="absolute left-1/2 top-4 h-5 w-20 -translate-x-1/2 rounded-full bg-[#1a1b22]" />
    </div>
  );
}

/** The phone app: three screens floating at different speeds as you scroll. */
export function PhoneSection() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y1 = useTransform(scrollYProgress, [0, 1], [80, -60]);
  const y2 = useTransform(scrollYProgress, [0, 1], [140, -120]);
  const y3 = useTransform(scrollYProgress, [0, 1], [60, -40]);
  const points = [
    ["One big mic on every screen", "A full-screen capture shows your words and what Goonj is picking up as you talk."],
    ["Brain dumps become checklists", "Keep or discard each idea, plan and to-do with a tap."],
    ["Deals and dates in your pocket", "Pipeline cards, payments and a calendar you move by voice."],
  ];
  return (
    <section id="phone" className="px-3 py-6">
      <div ref={ref} className="relative overflow-hidden rounded-[36px] bg-ink px-5 py-24 sm:px-12">
        <div aria-hidden className="pointer-events-none absolute right-[10%] top-1/3 size-[560px] rounded-full bg-[radial-gradient(circle,rgb(207_242_106/0.25),transparent_62%)] blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <Reveal><Pill dark>Built for the phone</Pill></Reveal>
            <BlurText as="h2" text="Your channel runs from your phone. So does Goonj." className="mt-6 block text-[36px] font-semibold leading-[1.04] tracking-[-0.035em] text-white sm:text-5xl" />
            <ul className="mt-10 space-y-6">
              {points.map(([t, d], i) => (
                <Reveal key={t} delay={i * 0.1}>
                  <li className="flex gap-4">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lime text-ink"><Check className="size-5" strokeWidth={3} /></span>
                    <span><span className="block text-[18px] font-semibold text-white">{t}</span><span className="mt-1 block text-[15px] leading-snug text-white/55">{d}</span></span>
                  </li>
                </Reveal>
              ))}
            </ul>
          </div>
          <div className="relative flex h-[560px] items-center justify-center sm:h-[620px]">
            <motion.div style={{ y: y1 }} className="absolute left-0 top-10 w-[34%] -rotate-6 sm:left-[2%]"><Phone src="/landing/shots/p-home.jpg" alt="Goonj home on a phone" /></motion.div>
            <motion.div style={{ y: y2 }} className="relative z-10 w-[40%]"><Phone src="/landing/shots/p-voice.jpg" alt="Goonj voice capture on a phone" className="ring-2 ring-lime/50" /></motion.div>
            <motion.div style={{ y: y3 }} className="absolute right-0 top-16 w-[34%] rotate-6 sm:right-[2%]"><Phone src="/landing/shots/p-deals.jpg" alt="Goonj brand deals on a phone" /></motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}

const TRUST = [
  { t: "Grounded numbers", d: "Every figure comes from your posts, the reel or the deal. The AI words the answer but never invents a number.", icon: ShieldCheck, c: "bg-success-soft text-success" },
  { t: "Nothing saved without a yes", d: "Goonj shows what it understood first. Say “haan” to save, and Undo puts everything back exactly.", icon: CheckCircle2, c: "bg-violet-soft text-violet" },
  { t: "Works with no keys", d: "Sample creators, your browser's speech and built-in rules run the whole app. One command with Docker.", icon: PlugZap, c: "bg-lime-soft text-[#3f5a00]" },
  { t: "Public data only", d: "Just a handle or link. No Instagram password, ever. Raw audio isn't stored.", icon: Lock, c: "bg-sky-soft text-sky" },
];

export function Trust() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-24">
      <SectionHead pill="Trust" title="Built to be right, not just fast" />
      <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {TRUST.map((x, i) => (
          <Reveal key={x.t} delay={i * 0.08} className="rounded-[28px] bg-white p-6 ring-1 ring-black/5 transition-transform hover:-translate-y-1">
            <span className={cn("grid size-12 place-items-center rounded-2xl", x.c)}><x.icon className="size-6" /></span>
            <h3 className="mt-5 text-[19px] font-semibold tracking-tight text-ink">{x.t}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-ink/55">{x.d}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

const LIVE = ["Ask your analytics", "Brain dumps & brainstorms", "Ideas & voice-edited scripts", "Link Lab", "Web research", "Brand deals", "Calendar", "Phone app"];
const NEXT = [
  { t: "Insights", d: "A dashboard and a weekly written summary", icon: BarChart3, tone: "violet" as const },
  { t: "Niche watch", d: "Top creators, hooks and formats", icon: Compass, tone: "sky" as const },
  { t: "Trackers", d: "Competitors watched, with alerts", icon: Radar, tone: "orange" as const },
  { t: "More languages", d: "Tamil, Telugu, Marathi, Bengali", icon: Languages, tone: "lime" as const },
  { t: "Instagram login", d: "Private insights: reach, watch time", icon: LogIn, tone: "white" as const },
  { t: "YouTube Shorts", d: "Your second platform, same mic", icon: MonitorPlay, tone: "orange" as const },
  { t: "Agencies", d: "Workspaces and client reports", icon: Building2, tone: "ink" as const },
  { t: "Marketplace", d: "Brands matched to creators who fit", icon: Store, tone: "violet" as const },
];

/** What is live now, and an arc of what comes next. */
export function ComingNext() {
  // The arc only reads as an arc in one row; on a phone the tiles sit level in a grid.
  const phone = useIsPhone();
  const mid = (NEXT.length - 1) / 2;
  return (
    <section id="next" className="mx-auto max-w-6xl px-5 py-24">
      <SectionHead pill="Roadmap" title="Live today, and what's coming next" />
      <Reveal className="mx-auto mt-10 flex max-w-4xl flex-wrap justify-center gap-2">
        {LIVE.map((l) => <span key={l} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[14px] font-medium text-ink ring-1 ring-black/5"><Check className="size-4 text-success" strokeWidth={3} />{l}</span>)}
      </Reveal>
      <div className="mt-16 flex flex-wrap justify-center gap-x-3 gap-y-8 sm:flex-nowrap sm:gap-x-2 lg:gap-x-4">
        {NEXT.map((n, i) => {
          const off = phone ? 0 : i - mid;
          return (
            <motion.div key={n.t} className="group flex w-[42%] flex-col items-center text-center sm:w-auto sm:flex-1"
              initial={{ opacity: 0, y: 60 }}
              whileInView={{ opacity: 1, y: Math.abs(off) * Math.abs(off) * 5 }}
              viewport={{ once: true, margin: "-10% 0px" }}
              transition={{ duration: 0.8, ease: EASE, delay: Math.abs(off) * 0.07 }}>
              {/* Only the tile leans into the arc; the words stay level. */}
              <motion.div initial={{ rotate: 0 }} whileInView={{ rotate: off * 6 }} viewport={{ once: true }} whileHover={{ rotate: 0, y: -12, scale: 1.08 }} transition={{ type: "spring", stiffness: 220, damping: 16 }}>
                <Tile tone={n.tone} size={84}><n.icon className="size-9" /></Tile>
              </motion.div>
              <p className="mt-4 text-[15px] font-semibold text-ink">{n.t}</p>
              <p className="mt-1 max-w-[150px] text-[13px] leading-snug text-ink/50">{n.d}</p>
              <span className="mt-2 rounded-full bg-ink/5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink/45">Coming next</span>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

export function FinalCta({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="px-3 py-6">
      <div className="relative overflow-hidden rounded-[36px] bg-lime px-5 py-24 text-center sm:px-12">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/landing/echo-rings.svg" alt="" aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 w-[900px] max-w-none -translate-x-1/2 -translate-y-1/2 opacity-40 mix-blend-multiply" />
        <div className="relative mx-auto max-w-3xl">
          <motion.span initial={{ scale: 0.6, opacity: 0 }} whileInView={{ scale: 1, opacity: 1 }} viewport={{ once: true }} transition={{ type: "spring", stiffness: 200, damping: 14 }} className="mx-auto grid size-20 place-items-center rounded-[24px] bg-ink text-lime shadow-xl"><Mic className="size-9" /></motion.span>
          <BlurText as="h2" text="Know what's working. Plan what's next. All with your voice." className="mt-8 block text-[38px] font-semibold leading-[1.02] tracking-[-0.04em] text-ink sm:text-6xl" />
          <Reveal delay={0.2}><p className="mx-auto mt-6 max-w-xl text-lg text-ink/70">Open the sample creator and try it. No sign-up, no keys, nothing to install.</p></Reveal>
          <Reveal delay={0.3} className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <DemoButton signedIn={signedIn} />
            {!signedIn && <Link href="/signup" className="inline-flex h-14 items-center rounded-full bg-white/60 px-6 text-[16px] font-semibold text-ink ring-1 ring-ink/10 transition-colors hover:bg-white">Create your account</Link>}
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="mx-3 mb-3 mt-6 overflow-hidden rounded-[36px] bg-white px-6 pt-14 ring-1 ring-black/5 sm:px-12">
      <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-[15px] leading-relaxed text-ink/55">The voice-first social media manager for India&rsquo;s creators. Analytics, research, scripts, deals and your calendar, all with your voice.</p>
        </div>
        {[
          ["Product", [["Features", "#features"], ["How it works", "#how"], ["Phone", "#phone"], ["Coming next", "#next"]]],
          ["Try it", [["Try the demo", "/login"], ["Create account", "/signup"], ["Sign in", "/login"]]],
          ["Open source", [["GitHub", "https://github.com/amit429/goonj-ai"], ["Run with Docker", "https://github.com/amit429/goonj-ai#-quick-start-one-command-no-keys"]]],
        ].map(([h, links]) => (
          <div key={h as string}>
            <p className="text-sm font-semibold text-ink">{h as string}</p>
            <ul className="mt-3 space-y-2">{(links as string[][]).map(([l, href]) => <li key={l}><a href={href} className="text-[15px] text-ink/55 transition-colors hover:text-ink">{l}</a></li>)}</ul>
          </div>
        ))}
      </div>
      <div className="mx-auto mt-10 flex max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-border py-5 text-sm text-ink/45">
        <span className="flex items-center gap-2"><Globe2 className="size-4" />Made in India, for creators who think in more than one language</span>
        <span>Hindi · English · Hinglish</span>
      </div>
      <motion.p aria-hidden initial={{ opacity: 0, y: 60, filter: "blur(16px)" }} whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }} viewport={{ once: true }} transition={{ duration: 1.2, ease: EASE }} className="-mb-[0.2em] select-none bg-gradient-to-b from-ink to-ink/0 bg-clip-text pt-[0.1em] text-center text-[25vw] font-semibold leading-[0.95] tracking-[-0.07em] text-transparent lg:text-[21vw]">
        Goonj
      </motion.p>
    </footer>
  );
}
