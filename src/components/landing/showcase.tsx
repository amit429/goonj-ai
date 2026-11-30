"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useScroll, useTransform } from "motion/react";
import { Check, IndianRupee, Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { EASE, SectionHead, Tile } from "./kit";

const SCREENS = [
  { id: "home", label: "Home", src: "/landing/shots/d-home.jpg", say: "“Kya chal raha hai is hafte?”", note: "Your week at a glance, with charts you can hover." },
  { id: "ask", label: "Ask", src: "/landing/shots/d-ask.jpg", say: "“October ke reels jo raat 8 baje ke baad post hue, compare karo”", note: "One-line answers, the table, and the reels behind every number." },
  { id: "dump", label: "Brain dump", src: "/landing/shots/d-dump.jpg", say: "“Okay random thoughts for December…”", note: "A minute of rambling, sorted into ideas, plans and to-dos." },
  { id: "ideas", label: "Ideas", src: "/landing/shots/d-ideas.jpg", say: "“Iska script likho, Hinglish mein”", note: "A board sorted for shooting, and scripts you edit by voice." },
  { id: "link", label: "Link Lab", src: "/landing/shots/d-linklab.jpg", say: "“Is reel ka hook kab land hota hai?”", note: "Why any reel works: hook timing, comment mood, against yours." },
  { id: "research", label: "Research", src: "/landing/shots/d-research.jpg", say: "“Brands 50K wale creators ko kitna dete hain?”", note: "Market questions answered from the web, every point cited." },
  { id: "deals", label: "Brand deals", src: "/landing/shots/d-deals.jpg", say: "“Zostel ne 45K pe haan bola, draft 16 Dec”", note: "Pipeline, payments and invoices, filed from one sentence." },
  { id: "calendar", label: "Calendar", src: "/landing/shots/d-calendar.jpg", say: "“Move Friday's reel to Saturday morning”", note: "Posts, shoots and deal dates in one place, moved by voice." },
];
const DWELL = 4200;

/** The app itself, screen by screen, in a big violet panel that tilts flat as you scroll to it. */
export function Showcase() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-20% 0px" });
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const rotateX = useTransform(scrollYProgress, [0, 1], [18, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.88, 1]);
  const y = useTransform(scrollYProgress, [0, 1], [60, 0]);

  useEffect(() => {
    if (!inView || hold) return;
    const t = setTimeout(() => setI((v) => (v + 1) % SCREENS.length), DWELL);
    return () => clearTimeout(t);
  }, [i, inView, hold]);
  const s = SCREENS[i];

  return (
    <section id="features" className="px-3 py-24">
      <SectionHead pill="The product" title="Every job behind the camera, in one place" sub="Your analytics, your research, your scripts and your business, all answering to one mic." />

      <div ref={ref} className="mx-auto mt-14 max-w-6xl [perspective:1600px]">
        <div role="tablist" aria-label="Screens" className="mx-auto mb-6 flex max-w-full gap-1 overflow-x-auto rounded-full bg-white p-1.5 shadow-sm ring-1 ring-black/5 [scrollbar-width:none] sm:w-fit [&::-webkit-scrollbar]:hidden">
          {SCREENS.map((x, j) => (
            <button key={x.id} role="tab" aria-selected={i === j} onClick={() => setI(j)} className={cn("relative shrink-0 overflow-hidden rounded-full px-4 py-2 text-sm font-semibold transition-colors", i === j ? "bg-ink text-white" : "text-ink/60 hover:text-ink")}>
              {x.label}
              {i === j && !hold && inView && <motion.span key={`p${j}`} aria-hidden className="absolute bottom-0 left-0 h-[2px] bg-lime" initial={{ width: "0%" }} animate={{ width: "100%" }} transition={{ duration: DWELL / 1000, ease: "linear" }} />}
            </button>
          ))}
        </div>

        <motion.div style={{ rotateX, scale, y }} className="relative origin-top rounded-[36px] bg-violet p-3 shadow-[0_60px_120px_-50px_rgb(110_86_207/0.8)] sm:p-6 lg:p-10" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
          <div aria-hidden className="pointer-events-none absolute inset-0 rounded-[36px] bg-[linear-gradient(rgb(255_255_255/0.07)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.07)_1px,transparent_1px)] [background-size:44px_44px]" />
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 rounded-b-[36px] bg-gradient-to-t from-[#4b36ad] to-transparent" />

          {/* Floating tiles at the panel's edges */}
          <motion.div aria-hidden className="absolute -left-6 top-24 z-20 hidden lg:block" animate={{ y: [0, -12, 0], rotate: [-8, -4, -8] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}>
            <Tile tone="white" size={92}><span className="text-center leading-none"><span className="block text-[11px] font-bold uppercase text-orange">Dec</span><span className="block text-[38px] font-semibold tracking-tight text-ink">18</span></span></Tile>
          </motion.div>
          <motion.div aria-hidden className="absolute -right-5 top-10 z-20 hidden lg:block" animate={{ y: [0, 10, 0], rotate: [8, 12, 8] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}>
            <Tile tone="lime" size={76}><Check className="size-9" strokeWidth={3} /></Tile>
          </motion.div>
          <motion.div aria-hidden className="absolute -right-7 bottom-28 z-20 hidden lg:block" animate={{ y: [0, -10, 0], rotate: [-6, -10, -6] }} transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}>
            <Tile tone="orange" size={70}><IndianRupee className="size-8" /></Tile>
          </motion.div>

          {/* Browser frame */}
          <div className="relative overflow-hidden rounded-[22px] bg-white shadow-2xl ring-1 ring-black/10">
            <div className="flex items-center gap-2 border-b border-border bg-[#f7f7f9] px-4 py-2.5">
              <span className="size-3 rounded-full bg-[#ff5f57]" /><span className="size-3 rounded-full bg-[#febc2e]" /><span className="size-3 rounded-full bg-[#28c840]" />
              <span className="mx-auto hidden rounded-md bg-white px-10 py-1 text-xs text-ink/45 ring-1 ring-border sm:block">goonj-ai.vercel.app/{s.id === "dump" ? "ask" : s.id === "link" ? "link-lab" : s.id}</span>
            </div>
            <div className="relative aspect-[16/10] bg-canvas">
              <AnimatePresence initial={false}>
                <motion.div key={s.id} className="absolute inset-0" initial={{ opacity: 0, scale: 1.03, filter: "blur(6px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease: EASE }}>
                  <Image src={s.src} alt={`Goonj ${s.label} screen`} fill sizes="(min-width: 1200px) 1100px, 100vw" className="object-cover object-top" priority={i === 0} />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* What you'd say on this screen */}
          <AnimatePresence mode="wait">
            <motion.div key={s.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.4, ease: EASE }} className="relative mt-5 flex flex-col items-center gap-2 text-center sm:mt-7 sm:flex-row sm:justify-center sm:gap-4">
              <span className="inline-flex items-center gap-2.5 rounded-full bg-ink py-2 pl-2 pr-4 text-[15px] text-white"><span className="grid size-7 place-items-center rounded-full bg-lime text-ink"><Mic className="size-3.5" /></span>{s.say}</span>
              <span className="text-[15px] text-white/80">{s.note}</span>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
}
