"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useInView } from "motion/react";
import { CalendarClock, Check, IndianRupee, Lightbulb, Mic, Sparkles, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { EASE, SectionHead, Wave } from "./kit";

const REDUCE = "(prefers-reduced-motion: reduce)";
/** Reduced motion, read in a way that hydrates cleanly: the server and first render say "no". */
function useReducedMotionSafe() {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(REDUCE); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => window.matchMedia(REDUCE).matches,
    () => false,
  );
}

const STEPS = [
  { t: "You speak", d: "Hold Space or tap the mic. Hindi, English or both in one sentence." },
  { t: "Goonj cleans it up", d: "Fillers go, spoken corrections are applied, key words are noticed." },
  { t: "It routes the work", d: "A router decides which agent each part belongs to." },
  { t: "You check it", d: "“Goonj understood” shows every change before anything is saved." },
  { t: "One yes saves it", d: "Say “haan” or tap Save. Undo puts everything back exactly." },
];
const RAW = ["Okay", "so", "umm", "December", "mein", "Goa", "series,", "like", "four", "reels,", "Tuesday", "and", "Friday", "evenings…", "aur", "boAt", "wala", "deal", "fifteenth", "no,", "eighteenth", "deadline", "hai"];
const FILLER = new Set(["umm", "like", "so"]);
const HOT = new Set(["December", "Goa", "series,", "four", "reels,", "Tuesday", "Friday", "eighteenth", "boAt"]);
const AGENTS = [
  { k: "Calendar", v: "4 posts · Tue & Fri 7 pm", icon: CalendarClock, c: "bg-[#2b1b63] text-[#c9bdf5]", dot: "bg-violet" },
  { k: "Brand deals", v: "boAt deadline → 18 Dec", icon: IndianRupee, c: "bg-[#4a2210] text-[#f6b27a]", dot: "bg-orange" },
  { k: "Ideas", v: "Goa series, 4 reels", icon: Lightbulb, c: "bg-[#22400a] text-lime", dot: "bg-lime" },
];

function Stage({ step }: { step: number }) {
  if (step === 0)
    return (
      <div className="flex flex-col items-center">
        <div className="relative">
          {[0, 1, 2].map((i) => <motion.span key={i} aria-hidden className="absolute inset-0 rounded-full border-2 border-lime" animate={{ scale: [1, 2.1], opacity: [0.6, 0] }} transition={{ duration: 2.2, repeat: Infinity, delay: i * 0.7 }} />)}
          <span className="relative grid size-24 place-items-center rounded-full bg-lime text-ink shadow-[0_0_60px_rgb(207_242_106/0.4)]"><Mic className="size-10" /></span>
        </div>
        <Wave bars={28} className="mt-12 h-20" />
        <p className="mt-6 flex items-center gap-2 font-mono text-sm text-white/60"><span className="size-2 animate-pulse rounded-full bg-red-500" />Listening · 0:14</p>
      </div>
    );
  if (step === 1)
    return (
      <div className="w-full max-w-xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-white/40">What you said</p>
        <p className="mt-3 text-[22px] font-medium leading-snug text-white sm:text-[26px]">
          {RAW.map((w, i) => (
            <motion.span key={i} className={cn("mr-[0.3em] inline-block", w === "fifteenth" && "text-white/35", HOT.has(w) && "text-lime")}
              initial={{ opacity: 0, y: 8 }}
              animate={FILLER.has(w) ? { opacity: [0, 1, 0], y: 0, width: [null, null, 0], marginRight: [null, null, 0] } : { opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06, duration: FILLER.has(w) ? 1.6 : 0.35 }}
              style={w === "fifteenth" ? { textDecoration: "line-through" } : undefined}>
              {w}
            </motion.span>
          ))}
        </p>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.6 }} className="mt-6 flex flex-wrap gap-2 text-sm">
          <span className="rounded-full bg-white/10 px-3 py-1 text-white/70">3 fillers removed</span>
          <span className="rounded-full bg-white/10 px-3 py-1 text-white/70">1 correction applied</span>
          <span className="rounded-full bg-lime/15 px-3 py-1 text-lime">Hinglish</span>
        </motion.div>
      </div>
    );
  if (step === 2)
    return (
      <div className="relative flex w-full max-w-xl items-center justify-between gap-6">
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 200, damping: 16 }} className="grid size-32 shrink-0 place-items-center rounded-full bg-violet text-center shadow-[0_0_70px_rgb(110_86_207/0.5)]">
          <span><Sparkles className="mx-auto size-6 text-white" /><span className="mt-1 block text-sm font-bold text-white">Router</span><span className="block text-[11px] text-white/70">what did you mean?</span></span>
        </motion.div>
        <svg aria-hidden className="absolute left-32 top-1/2 h-48 w-[calc(100%-22rem)] -translate-y-1/2 overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
          {[12, 50, 88].map((y, i) => <motion.path key={i} d={`M0 50 C 40 50, 60 ${y}, 100 ${y}`} fill="none" stroke="#CFF26A" strokeOpacity={0.6} strokeWidth={0.8} vectorEffect="non-scaling-stroke" strokeDasharray="3 5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.3 + i * 0.25, duration: 0.6 }} />)}
        </svg>
        <div className="space-y-4">
          {AGENTS.map((a, i) => (
            <motion.div key={a.k} initial={{ opacity: 0, x: 24, scale: 0.9 }} animate={{ opacity: 1, x: 0, scale: 1 }} transition={{ delay: 0.6 + i * 0.25, type: "spring", stiffness: 220, damping: 18 }} className={cn("flex w-48 items-center gap-2.5 rounded-full px-4 py-3 text-[15px] font-semibold sm:w-56", a.c)}>
              <a.icon className="size-4" />{a.k}
            </motion.div>
          ))}
        </div>
      </div>
    );
  if (step === 3)
    return (
      <motion.div initial={{ y: 30, opacity: 0, rotate: -2 }} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ duration: 0.6, ease: EASE }} className="w-full max-w-md rounded-[26px] bg-white p-6 text-ink shadow-2xl ring-2 ring-lime">
        <p className="text-xs font-bold uppercase tracking-wider text-ink/45">Goonj understood</p>
        <p className="mt-1 text-sm italic text-ink/50">“December mein Goa series… boAt wala deal eighteenth deadline hai”</p>
        <ul className="mt-4 space-y-3">
          {AGENTS.map((a, i) => (
            <motion.li key={a.k} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.2, duration: 0.45, ease: EASE }} className="flex items-center gap-3 text-[15px]">
              <span className={cn("size-2.5 shrink-0 rounded-full", a.dot)} /><span className="font-semibold">{a.k}</span><span className="truncate text-ink/60">{a.v}</span>
            </motion.li>
          ))}
        </ul>
        <div className="mt-5 flex gap-2"><span className="flex-1 rounded-xl bg-ink py-3 text-center text-sm font-semibold text-white">Yes, save it</span><span className="rounded-xl px-4 py-3 text-sm text-ink/50 ring-1 ring-border">Discard</span></div>
        <p className="mt-3 text-center text-xs text-ink/45">or just say “haan”</p>
      </motion.div>
    );
  return (
    <div className="flex w-full max-w-md flex-col items-center">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="self-end rounded-2xl rounded-br-md bg-white/10 px-4 py-2.5 text-white">“haan”</motion.div>
      <motion.span initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.3, type: "spring", stiffness: 240, damping: 14 }} className="mt-6 grid size-24 place-items-center rounded-[28px] bg-lime text-ink shadow-[0_0_60px_rgb(207_242_106/0.45)]"><Check className="size-12" strokeWidth={3} /></motion.span>
      <ul className="mt-7 w-full space-y-2.5">
        {AGENTS.map((a, i) => (
          <motion.li key={a.k} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 + i * 0.15 }} className="flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-3 text-[15px] text-white ring-1 ring-white/10">
            <Check className="size-4 text-lime" strokeWidth={3} /><span className="font-semibold">{a.k}</span><span className="truncate text-white/55">{a.v}</span>
          </motion.li>
        ))}
      </ul>
      <p className="mt-4 flex items-center gap-1.5 text-sm text-white/50"><Undo2 className="size-4" />Changed your mind? Undo puts it all back.</p>
    </div>
  );
}

/** "How it works", told as one voice note playing out, step by step. */
export function HowItWorks() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-25% 0px" });
  const reduced = useReducedMotionSafe();
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (!inView || paused || reduced) return;
    const t = setTimeout(() => setStep((s) => (s + 1) % STEPS.length), step === 1 ? 3800 : 3000);
    return () => clearTimeout(t);
  }, [inView, paused, step, reduced]);

  return (
    <section id="how" className="px-3 py-6">
      <div ref={ref} className="relative overflow-hidden rounded-[36px] bg-ink px-5 py-24 sm:px-10">
        <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full bg-[radial-gradient(circle,rgb(110_86_207/0.35),transparent_65%)] blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-48 -left-32 size-[520px] rounded-full bg-[radial-gradient(circle,rgb(207_242_106/0.18),transparent_65%)] blur-2xl" />
        <SectionHead dark pill="How it works" title="One voice note. Everything filed." sub="Every flow in Goonj follows the same five steps, whether you're asking about your numbers or telling it a brand said yes." />

        {reduced ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/landing/voice-flow.svg" alt="You speak, Goonj cleans it up, routes it to the right agent, shows what it understood, and saves on your yes" className="mx-auto mt-14 w-full max-w-5xl" />
        ) : (
          <div className="relative mx-auto mt-16 grid max-w-6xl gap-8 lg:grid-cols-[360px_1fr]" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
            <ol className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] lg:flex-col lg:overflow-visible [&::-webkit-scrollbar]:hidden">
              {STEPS.map((s, i) => (
                <li key={s.t} className="shrink-0 lg:shrink">
                  <button onClick={() => setStep(i)} aria-current={step === i ? "step" : undefined} className={cn("relative w-56 overflow-hidden rounded-2xl p-4 text-left transition-colors lg:w-full", step === i ? "bg-white/10" : "hover:bg-white/5")}>
                    <span className="flex items-center gap-3">
                      <span className={cn("grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold transition-colors", step === i ? "bg-lime text-ink" : "bg-white/10 text-white/60")}>{i + 1}</span>
                      <span className={cn("text-[16px] font-semibold", step === i ? "text-white" : "text-white/60")}>{s.t}</span>
                    </span>
                    <span className={cn("mt-1.5 block pl-11 text-sm leading-snug transition-colors", step === i ? "text-white/60" : "text-white/35")}>{s.d}</span>
                    {step === i && !paused && <motion.span key={`bar-${i}`} aria-hidden className="absolute bottom-0 left-0 h-0.5 bg-lime" initial={{ width: "0%" }} animate={{ width: "100%" }} transition={{ duration: step === 1 ? 3.8 : 3, ease: "linear" }} />}
                  </button>
                </li>
              ))}
            </ol>
            <div className="relative grid min-h-[460px] place-items-center overflow-hidden rounded-[28px] bg-[#14151b] p-6 ring-1 ring-white/10 sm:p-10">
              <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,rgb(255_255_255/0.06)_1px,transparent_1.2px)] [background-size:20px_20px]" />
              <AnimatePresence mode="wait">
                <motion.div key={step} className="relative flex w-full justify-center" initial={{ opacity: 0, scale: 0.96, filter: "blur(8px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 1.02, filter: "blur(8px)" }} transition={{ duration: 0.45, ease: EASE }}>
                  <Stage step={step} />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
