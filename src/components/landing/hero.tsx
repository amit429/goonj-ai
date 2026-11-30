"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from "motion/react";
import { ArrowRight, Check, CalendarClock, IndianRupee, Lightbulb, Link2, Loader2, MessageCircle, Mic, Play } from "lucide-react";
import { demoSignInAction } from "@/actions/auth";
import { initialFormState } from "@/lib/validation/auth";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";
import { BlurText, EASE, Tile, Wave } from "./kit";

/** The main call to action: signs straight into the sample creator, or opens your workspace. */
export function DemoButton({ signedIn, className, label = "Try the demo — no sign-up" }: { signedIn: boolean; className?: string; label?: string }) {
  const [state, action, pending] = useActionState(demoSignInAction, initialFormState);
  const cls = cn("group inline-flex h-14 items-center gap-3 rounded-full bg-ink pl-2 pr-6 text-[16px] font-semibold text-white shadow-[0_18px_40px_-14px_rgb(11_11_15/0.6)] transition-transform hover:-translate-y-0.5 active:translate-y-0", className);
  const dot = <span className="grid size-10 place-items-center rounded-full bg-lime text-ink transition-transform group-hover:scale-110">{pending ? <Loader2 className="size-5 animate-spin" /> : <Mic className="size-5" />}</span>;
  if (signedIn) return <Link href="/home" className={cls}>{dot}Open your workspace<ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></Link>;
  return (
    <form action={action} className="inline-flex flex-col items-center">
      <button type="submit" disabled={pending} className={cls}>{dot}{label}<ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></button>
      {state.message && <p role="alert" className="mt-2 text-sm text-destructive">{state.message}</p>}
    </form>
  );
}

export function Nav({ signedIn }: { signedIn: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const links = [["Features", "#features"], ["How it works", "#how"], ["Phone", "#phone"], ["Coming next", "#next"]];
  return (
    <motion.header initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.7, ease: EASE }} className="fixed inset-x-0 top-3 z-50 flex justify-center px-3">
      <nav aria-label="Main" className={cn("flex w-full max-w-4xl items-center gap-2 rounded-full border py-2 pl-3 pr-2 transition-all duration-300", scrolled ? "border-border bg-white/80 shadow-[0_12px_40px_-16px_rgb(11_11_15/0.35)] backdrop-blur-xl" : "border-transparent bg-white/50 backdrop-blur-md")}>
        <Link href="/" aria-label="Goonj home" className="shrink-0"><Logo className="[&>span:first-child]:size-8 [&>span:last-child]:text-lg" /></Link>
        <ul className="mx-auto hidden items-center gap-1 md:flex">
          {links.map(([l, h]) => <li key={h}><a href={h} className="rounded-full px-3.5 py-2 text-sm font-medium text-ink/70 transition-colors hover:bg-ink/5 hover:text-ink">{l}</a></li>)}
        </ul>
        <div className="ml-auto flex items-center gap-1.5 md:ml-0">
          {signedIn ? (
            <Link href="/home" className="rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white">Open workspace</Link>
          ) : (
            <>
              <Link href="/login" className="hidden rounded-full px-4 py-2.5 text-sm font-medium text-ink/80 hover:bg-ink/5 sm:block">Sign in</Link>
              <Link href="/signup" className="rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5">Get started</Link>
            </>
          )}
        </div>
      </nav>
    </motion.header>
  );
}

// ── The hero's floating pieces ──────────────────────────────────────────────

/** Moves a little against the pointer, so the hero feels like layers in depth. */
function useDepth(mx: MotionValue<number>, my: MotionValue<number>, depth: number) {
  const x = useTransform(mx, (v) => v * depth);
  const y = useTransform(my, (v) => v * depth);
  return { x, y };
}

function Floater({ mx, my, depth, className, children, delay = 0, rotate = 0, float = 10 }: { mx: MotionValue<number>; my: MotionValue<number>; depth: number; className: string; children: React.ReactNode; delay?: number; rotate?: number; float?: number }) {
  const { x, y } = useDepth(mx, my, depth);
  return (
    <motion.div className={cn("absolute", className)} style={{ x, y }}>
      <motion.div
        initial={{ opacity: 0, scale: 0.6, rotate: rotate - 12, filter: "blur(10px)" }}
        animate={{ opacity: 1, scale: 1, rotate, filter: "blur(0px)" }}
        transition={{ duration: 0.9, ease: EASE, delay: 0.4 + delay }}
      >
        <motion.div animate={{ y: [0, -float, 0] }} transition={{ duration: 5 + delay * 2, repeat: Infinity, ease: "easeInOut" }}>
          {children}
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

const SAID = "Okay so December mein Goa series, four reels, Tuesday and Friday… boAt wala deal fifteenth no, eighteenth deadline hai";

function TranscriptCard() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setN((v) => (v >= SAID.length + 40 ? 0 : v + 1)), 45);
    return () => clearInterval(t);
  }, []);
  const shown = SAID.slice(0, Math.min(n, SAID.length));
  const parts = shown.split(/(Goa series|fifteenth|eighteenth|Tuesday and Friday|boAt wala deal)/);
  return (
    <div className="w-[260px] rounded-[22px] bg-[#fdfde8] p-4 shadow-[0_24px_50px_-20px_rgb(11_11_15/0.45)] ring-1 ring-black/5">
      <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-ink/50"><span className="size-2 animate-pulse rounded-full bg-red-500" />Listening · Hinglish</p>
      <p className="mt-2 min-h-[96px] text-[14px] leading-snug text-ink">
        {parts.map((p, i) => (p === "fifteenth" ? <span key={i} className="text-ink/35 line-through">{p}</span> : /Goa series|eighteenth|Tuesday and Friday|boAt wala deal/.test(p) ? <span key={i} className="rounded bg-lime px-0.5">{p}</span> : <span key={i}>{p}</span>))}
        <span className="ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 animate-pulse bg-ink" />
      </p>
    </div>
  );
}

function UnderstoodCard() {
  const rows = [["Calendar", "4 posts · Tue & Fri, 7 pm", "bg-violet"], ["Brand deal", "boAt deadline → 18 Dec", "bg-orange"], ["Idea", "Goa series", "bg-[#7fb81f]"]];
  return (
    <div className="w-[270px] rounded-[22px] bg-white p-4 shadow-[0_24px_50px_-20px_rgb(11_11_15/0.45)] ring-1 ring-black/5">
      <p className="text-[11px] font-bold uppercase tracking-wider text-ink/45">Goonj understood</p>
      <ul className="mt-2.5 space-y-2">
        {rows.map(([k, v, c], i) => (
          <motion.li key={k} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.2 + i * 0.25, duration: 0.5, ease: EASE }} className="flex items-center gap-2.5 text-[13px]">
            <span className={cn("size-2 shrink-0 rounded-full", c)} /><span className="font-semibold text-ink">{k}</span><span className="truncate text-ink/60">{v}</span>
          </motion.li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        <span className="flex-1 rounded-xl bg-ink py-2 text-center text-[13px] font-semibold text-white">Save · “haan”</span>
        <span className="rounded-xl px-3 py-2 text-[13px] text-ink/50 ring-1 ring-border">Discard</span>
      </div>
    </div>
  );
}

function ViewsCard() {
  const bars = [34, 52, 40, 88, 46, 60, 72];
  return (
    <div className="w-[230px] rounded-[22px] bg-ink p-4 text-white shadow-[0_24px_50px_-20px_rgb(11_11_15/0.55)]">
      <div className="flex items-center justify-between text-[11px] text-white/55"><span>Last 7 days</span><span className="font-semibold text-lime">▲ 18%</span></div>
      <p className="mt-1 text-[26px] font-bold tracking-tight">412K <span className="text-[12px] font-normal text-white/55">views</span></p>
      <div className="mt-2 flex h-12 items-end gap-1.5">
        {bars.map((b, i) => <motion.span key={i} className={cn("flex-1 rounded-md", i === 3 ? "bg-lime" : "bg-white/20")} initial={{ height: 4 }} animate={{ height: `${b}%` }} transition={{ delay: 1 + i * 0.08, duration: 0.8, ease: EASE }} />)}
      </div>
    </div>
  );
}

function CalendarCard() {
  return (
    <div className="w-[240px] rounded-[22px] bg-white p-4 shadow-[0_24px_50px_-20px_rgb(11_11_15/0.45)] ring-1 ring-black/5">
      <p className="text-[11px] font-bold uppercase tracking-wider text-ink/45">Thursday, 3 Dec</p>
      <div className="mt-2 rounded-xl border-l-4 border-sky bg-sky-soft/60 px-3 py-2">
        <p className="text-[13px] font-semibold text-ink">Shoot: Goa myths B-roll</p>
        <p className="text-[12px] text-ink/55">7:30 pm · Baga beach · 2h</p>
      </div>
      <div className="mt-2 rounded-xl border-l-4 border-orange bg-orange-soft/60 px-3 py-2">
        <p className="text-[13px] font-semibold text-ink">boAt — reel draft</p>
        <p className="text-[12px] text-ink/55">Deal · ₹60K</p>
      </div>
    </div>
  );
}

// Where the lines from the mic go, in a 1200 × 720 box.
const LINES = [
  "M600 300 C 470 300, 420 170, 300 150",
  "M600 300 C 470 300, 440 340, 330 380",
  "M600 300 C 480 320, 380 520, 230 560",
  "M600 300 C 730 300, 780 170, 900 150",
  "M600 300 C 730 300, 760 340, 870 380",
  "M600 300 C 720 320, 820 520, 960 560",
];

export function Hero({ signedIn }: { signedIn: boolean }) {
  const mx = useSpring(useMotionValue(0), { stiffness: 60, damping: 20 });
  const my = useSpring(useMotionValue(0), { stiffness: 60, damping: 20 });
  const onMove = (e: React.PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    mx.set(((e.clientX - r.left) / r.width - 0.5) * 2);
    my.set(((e.clientY - r.top) / r.height - 0.5) * 2);
  };

  return (
    <section onPointerMove={onMove} className="relative px-3 pt-3">
      <div className="relative overflow-hidden rounded-[36px] border border-black/5 bg-[#eef0f3] bg-[radial-gradient(circle,#d3d6dd_1px,transparent_1.2px)] [background-size:22px_22px]">
        {/* Soft colour behind the mic */}
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-[30%] size-[640px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgb(207_242_106/0.45),transparent_62%)] blur-2xl" />

        {/* Lines from the mic to every agent, with dots travelling along them */}
        <svg aria-hidden viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block">
          {LINES.map((d, i) => (
            <g key={i}>
              <motion.path d={d} fill="none" stroke="#0b0b0f" strokeOpacity={0.1} strokeWidth={1.5} strokeDasharray="4 6" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, ease: EASE, delay: 0.3 + i * 0.08 }} />
              <circle r={3.5} fill={["#6E56CF", "#0891B2", "#0b0b0f", "#F2994A", "#6E56CF", "#0891B2"][i]}>
                <animateMotion dur={`${3 + (i % 3)}s`} repeatCount="indefinite" path={d} keyPoints="1;0" keyTimes="0;1" calcMode="linear" begin={`${i * 0.4}s`} />
              </circle>
            </g>
          ))}
        </svg>

        {/* Floating pieces (laptop and up) */}
        <div className="pointer-events-none absolute inset-0 hidden lg:block" aria-hidden>
          <Floater mx={mx} my={my} depth={-14} className="left-[3%] top-[11%]" rotate={-5} delay={0}><TranscriptCard /></Floater>
          <Floater mx={mx} my={my} depth={-22} className="left-[8%] top-[45%]" delay={0.2}><Tile tone="violet" size={64}><MessageCircle className="size-7" /></Tile></Floater>
          <Floater mx={mx} my={my} depth={-10} className="left-[5%] top-[66%]" rotate={4} delay={0.3}><ViewsCard /></Floater>
          <Floater mx={mx} my={my} depth={-26} className="left-[22%] top-[14%]" rotate={-8} delay={0.5} float={14}><Tile tone="sky" size={52}><Link2 className="size-6" /></Tile></Floater>
          <Floater mx={mx} my={my} depth={14} className="right-[3%] top-[10%]" rotate={4} delay={0.15}><UnderstoodCard /></Floater>
          <Floater mx={mx} my={my} depth={22} className="right-[8%] top-[46%]" rotate={6} delay={0.35}><Tile tone="orange" size={64}><IndianRupee className="size-7" /></Tile></Floater>
          <Floater mx={mx} my={my} depth={12} className="right-[4%] top-[64%]" rotate={-4} delay={0.25}><CalendarCard /></Floater>
          <Floater mx={mx} my={my} depth={26} className="right-[23%] top-[15%]" rotate={9} delay={0.55} float={14}><Tile tone="lime" size={52}><Lightbulb className="size-6" /></Tile></Floater>
          <Floater mx={mx} my={my} depth={18} className="left-[20%] top-[84%]" rotate={-10} delay={0.6}><Tile tone="white" size={48}><CalendarClock className="size-5" /></Tile></Floater>
        </div>

        <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center px-5 pb-20 pt-32 text-center sm:pt-36 lg:pb-28 lg:pt-40">
          {/* The mic, echoing */}
          <motion.div initial={{ scale: 0.4, opacity: 0, rotate: -20 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 160, damping: 14, delay: 0.1 }} className="relative">
            {[0, 1, 2].map((i) => (
              <motion.span key={i} aria-hidden className="absolute inset-0 rounded-[30px] border-2 border-lime" animate={{ scale: [1, 2.3], opacity: [0.7, 0] }} transition={{ duration: 2.6, repeat: Infinity, delay: i * 0.85, ease: "easeOut" }} />
            ))}
            <Tile tone="ink" size={104}><Wave bars={6} className="h-11" /></Tile>
          </motion.div>

          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.6 }} className="mt-8 inline-flex items-center gap-2 rounded-full bg-white/80 px-3.5 py-1.5 text-[13px] font-medium text-ink/70 ring-1 ring-black/5 backdrop-blur">
            <span className="size-1.5 rounded-full bg-[#7fb81f]" />Voice-first social media manager · Hindi · English · Hinglish
          </motion.p>

          <h1 className="mt-6 text-[44px] font-semibold leading-[0.98] tracking-[-0.045em] text-ink sm:text-[64px] lg:text-[84px]">
            <BlurText text="Know what's working." delay={0.25} className="block" />
            <BlurText text="Plan what's next." delay={0.5} className="block text-ink/35" />
            <span className="mt-1 block">
              <BlurText text="All with" delay={0.75} />{" "}
              <motion.span initial={{ opacity: 0, scale: 0.8, filter: "blur(10px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} transition={{ delay: 0.95, duration: 0.7, ease: EASE }} className="relative inline-flex items-center gap-3 rounded-[22px] bg-lime px-4 pb-1 align-middle">
                your voice
                <Wave bars={5} color="bg-ink" className="hidden h-8 sm:flex" />
              </motion.span>
            </span>
          </h1>

          <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1, duration: 0.7, ease: EASE }} className="mt-7 max-w-2xl text-[18px] leading-relaxed text-ink/60">
            Talk about anything: your numbers, a reel you love, a brand that said yes, your plan for the week. Goonj reads your page, researches your niche, writes your scripts and runs your deals and calendar. It shows what it understood before anything is saved.
          </motion.p>

          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.25, duration: 0.7, ease: EASE }} className="mt-9 flex flex-col items-center gap-3 sm:flex-row">
            <DemoButton signedIn={signedIn} />
            <a href="#how" className="inline-flex h-14 items-center gap-2.5 rounded-full bg-white px-6 text-[16px] font-semibold text-ink ring-1 ring-border transition-colors hover:bg-white/70"><Play className="size-4 fill-ink" />See how it works</a>
          </motion.div>
          <motion.ul initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5 }} className="mt-7 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13px] text-ink/55">
            {["Runs with no API keys", "Desktop and phone", "Every number shows its source"].map((t) => <li key={t} className="flex items-center gap-1.5"><Check className="size-3.5 text-[#5c8a12]" strokeWidth={3} />{t}</li>)}
          </motion.ul>
        </div>
      </div>
    </section>
  );
}
