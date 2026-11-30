"use client";

import { useRef } from "react";
import { motion, useInView } from "motion/react";
import { Binoculars, ChartColumn, Flame, Handshake, Keyboard, Mic, PenLine, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { CountUp, EASE, Reveal, SectionHead } from "./kit";

const PHRASES = [
  ["Meri last reel kyun nahi chali?", "Ask"],
  ["Zostel ne 45K pe haan bola, draft 16 Dec", "Brand deal"],
  ["Thursday 7:30 pm Goa reel shoot", "Calendar"],
  ["Iska script likho, Hinglish mein", "Script"],
  ["Hook aur punchy karo", "Edit"],
  ["Brands 50K wale travel creators ko kitna dete hain?", "Research"],
  ["October ke reels jo raat 8 baje ke baad post hue, compare karo", "Ask"],
  ["Move Friday's reel to Saturday morning", "Calendar"],
  ["Okay random thoughts for December…", "Brain dump"],
  ["boAt ka payment aa gaya", "Brand deal"],
  ["Ye har hafte track karo", "Tracker"],
  ["Is reel ka hook kab land hota hai?", "Link Lab"],
];

function Row({ items, reverse = false }: { items: string[][]; reverse?: boolean }) {
  return (
    <div className="flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]">
      <motion.ul className="flex shrink-0 gap-3 pr-3" animate={{ x: reverse ? ["-50%", "0%"] : ["0%", "-50%"] }} transition={{ duration: 45, repeat: Infinity, ease: "linear" }}>
        {[...items, ...items].map(([t, k], i) => (
          <li key={i} className="flex shrink-0 items-center gap-2.5 rounded-full bg-white py-2 pl-2 pr-4 text-[15px] text-ink shadow-sm ring-1 ring-black/5">
            <span className="grid size-7 place-items-center rounded-full bg-ink text-lime"><Mic className="size-3.5" /></span>
            “{t}”
            <span className="rounded-full bg-canvas px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-ink/50">{k}</span>
          </li>
        ))}
      </motion.ul>
    </div>
  );
}

/** Real things creators say, scrolling past: what Goonj understands. */
export function SpokenMarquee() {
  return (
    <section aria-label="Things creators say to Goonj" className="space-y-3 py-14">
      <Reveal><p className="mb-6 text-center text-sm font-medium text-ink/50">Say it the way you would to a friend. Goonj knows what to do with it.</p></Reveal>
      <Row items={PHRASES.slice(0, 6)} />
      <Row items={PHRASES.slice(6)} reverse />
    </section>
  );
}

const WEEK = [
  ["Check your own numbers", "Scroll Insights, guess why one reel did 10x", ChartColumn],
  ["Watch competitors", "Visit the top accounts in your niche, one by one", Binoculars],
  ["Find what's working", "Scroll Reels for hooks, formats and audio", Flame],
  ["Research the market", "Google what brands pay, the rules, what people search", Search],
  ["Write ideas and scripts", "Typed late at night, in English", PenLine],
  ["Run the business", "Deals in DMs, fees in Excel, dates in notes", Handshake],
] as const;

function WeekList() {
  const ref = useRef<HTMLUListElement>(null);
  const inView = useInView(ref, { once: true, margin: "-20% 0px" });
  return (
    <ul ref={ref} className="space-y-2.5">
      {WEEK.map(([t, d, Icon], i) => (
        <motion.li key={t} initial={{ opacity: 0, x: -20 }} animate={inView ? { opacity: 1, x: 0 } : undefined} transition={{ delay: i * 0.08, duration: 0.6, ease: EASE }} className="flex items-center gap-4 rounded-2xl bg-white p-3.5 pr-4 ring-1 ring-black/5">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-canvas text-ink/60"><Icon className="size-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="relative block w-fit text-[16px] font-semibold text-ink">
              {t}
              <motion.span aria-hidden className="absolute left-0 top-1/2 h-[2px] w-full origin-left bg-ink/60" initial={{ scaleX: 0 }} animate={inView ? { scaleX: 1 } : undefined} transition={{ delay: 1 + i * 0.35, duration: 0.45, ease: EASE }} />
            </span>
            <span className="block truncate text-sm text-ink/50">{d}</span>
          </span>
          <motion.span initial={{ opacity: 0, scale: 0.6 }} animate={inView ? { opacity: 1, scale: 1 } : undefined} transition={{ delay: 1.25 + i * 0.35, type: "spring", stiffness: 300, damping: 18 }} className="hidden shrink-0 items-center gap-1.5 rounded-full bg-lime px-3 py-1.5 text-xs font-bold text-ink sm:inline-flex">
            <Mic className="size-3.5" />Just say it
          </motion.span>
          <Keyboard aria-hidden className="size-4 shrink-0 text-ink/25 sm:hidden" />
        </motion.li>
      ))}
    </ul>
  );
}

const STATS = [
  { n: 4.12, d: 2, s: "M", label: "creators in India in 2025, up from 0.96M in 2020", src: "ISB × HashFame" },
  { n: 66, d: 0, s: "%", label: "of them live outside the metros, running a business alone", src: "ISB × HashFame" },
  { n: 3, d: 0, s: "×", label: "faster to speak than to type on a phone", src: "Stanford, 2016" },
  { n: 480, d: 0, s: "M", label: "Instagram users in India, the most in the world", src: "Statista, 2025" },
];

/** The problem: a creator's typed week, and why voice fits India. */
export function Problem() {
  return (
    <section id="problem" className="mx-auto max-w-6xl px-5 py-24">
      <SectionHead pill="The problem" title="Before one reel is shot, a creator types for hours" sub="India's creators are one-person businesses. The research, the writing and the admin around every post is typed across five or six tools, mostly in English. But ideas arrive out loud." />
      <div className="mt-16 grid items-start gap-10 lg:grid-cols-[1.1fr_1fr]">
        <WeekList />
        <Reveal delay={0.1} className="rounded-[28px] bg-ink p-7 text-white">
          <p className="text-sm font-semibold uppercase tracking-wider text-lime">Why voice, why India</p>
          <p className="mt-3 text-[26px] font-semibold leading-tight tracking-tight">Creators think in Hinglish. Their tools expect English and a keyboard.</p>
          <p className="mt-4 text-[15px] leading-relaxed text-white/60">Indians already use voice search about twice as much as the rest of the world, and Hindi voice queries are growing fast. Goonj makes voice the whole interface: you talk the way you think, self-corrections and all.</p>
          <div className="mt-6 flex items-center gap-3 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
            <span className="text-[13px] text-white/50 line-through">fifteenth</span><span className="text-white/40">→</span><span className="rounded-md bg-lime px-1.5 text-[13px] font-semibold text-ink">eighteenth</span>
            <span className="ml-auto text-[12px] text-white/45">corrections handled for you</span>
          </div>
        </Reveal>
      </div>

      {/* Stats on a line, each on its own node */}
      <div className="relative mt-20">
        <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-border" />
        <div className="grid grid-cols-2 lg:grid-cols-4">
          {STATS.map((s, i) => (
            <Reveal key={s.label} delay={i * 0.08} className={cn("relative border-border px-5 pb-2 pt-10", i > 0 && "lg:border-l", i % 2 === 1 && "border-l lg:border-l")}>
              <span aria-hidden className="absolute -top-[7px] left-5 size-3.5 rounded-full border border-border bg-white" />
              <CountUp to={s.n} decimals={s.d} suffix={s.s} className="text-[44px] font-semibold tracking-[-0.04em] text-ink" />
              <p className="mt-1 text-[15px] leading-snug text-ink/65">{s.label}</p>
              <p className="mt-2 text-xs text-ink/40">{s.src}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
