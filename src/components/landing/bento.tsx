"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView } from "motion/react";
import { Check, ChartColumn, CalendarClock, Globe, IndianRupee, Lightbulb, Link2, Mic, Brain } from "lucide-react";
import { cn } from "@/lib/utils";
import { EASE, Reveal, SectionHead } from "./kit";

/** Steps 0…n-1 on a timer, only while the card is on screen. */
function useLoop(n: number, ms: number) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-15% 0px" });
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const t = setInterval(() => setI((v) => (v + 1) % n), ms);
    return () => clearInterval(t);
  }, [inView, n, ms]);
  return { ref, i, inView };
}

function Card({ className, icon: Icon, tone, title, body, children, dashed = false }: { className?: string; icon: typeof Mic; tone: string; title: string; body: string; children: React.ReactNode; dashed?: boolean }) {
  return (
    <Reveal className={cn("group relative flex flex-col overflow-hidden rounded-[30px] p-6", dashed ? "border-2 border-dashed border-ink/15 bg-transparent" : "bg-white ring-1 ring-black/5", className)}>
      <div className="relative min-h-[220px] flex-1">{children}</div>
      <div className="mt-6 flex items-start gap-3">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", tone)}><Icon className="size-5" /></span>
        <div><h3 className="text-[19px] font-semibold tracking-tight text-ink">{title}</h3><p className="mt-1 text-[15px] leading-snug text-ink/55">{body}</p></div>
      </div>
    </Reveal>
  );
}

function AskMini() {
  const { ref, i } = useLoop(2, 3200);
  return (
    <div ref={ref} className="space-y-3">
      <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-ink px-4 py-2.5 text-[14px] text-white">October ke reels jo raat 8 baje ke baad post hue, compare karo</div>
      <div className="rounded-2xl bg-canvas p-4">
        <p className="flex flex-wrap gap-1.5 text-[11px]"><span className="rounded-full bg-violet-soft px-2 py-0.5 font-semibold text-violet">Analytics</span><span className="rounded-full bg-white px-2 py-0.5 text-ink/60">October</span><span className="rounded-full bg-white px-2 py-0.5 text-ink/60">After 8 pm vs rest</span></p>
        <p className="mt-2 text-[17px] font-semibold leading-snug text-ink">Reels after 8 pm got <mark className="rounded bg-lime px-1">2.4× the median views</mark></p>
        {[["After 8 pm", "38.9K", 100], ["Rest", "16K", 41]].map(([k, v, w], j) => (
          <div key={k as string} className="mt-2.5">
            <div className="flex justify-between text-[12px] text-ink/60"><span>{k}</span><span className="font-semibold text-ink">{v}</span></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-white"><motion.div key={`${i}-${j}`} className={cn("h-full rounded-full", j === 0 ? "bg-violet" : "bg-violet/35")} initial={{ width: 0 }} animate={{ width: `${w}%` }} transition={{ duration: 1, ease: EASE, delay: j * 0.15 }} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

const DUMP = [["IDEA", "Goa under 5K — series", "bg-lime-soft text-[#3f5a00]"], ["PLAN", "Mon, Wed, Fri at 8:30 pm", "bg-violet-soft text-violet"], ["TO-DO", "Reply to Zostel this week", "bg-canvas text-ink"], ["RESEARCH", "What travel creators charge", "bg-sky-soft text-sky"]];
function DumpMini() {
  const { ref, i } = useLoop(6, 900);
  const shown = Math.min(i, DUMP.length);
  return (
    <div ref={ref}>
      <p className="rounded-2xl bg-[#fdfde8] p-3.5 text-[13px] leading-snug text-ink/80 ring-1 ring-black/5">“Okay random thoughts for December. Goa under 5K wala series… har Monday Wednesday Friday raat 8:30… Zostel ko reply karna hai… check karna hai creators kya rate lete hain.”</p>
      <ul className="mt-3 space-y-2">
        {DUMP.map(([t, v, c], j) => (
          <motion.li key={t} animate={{ opacity: j < shown ? 1 : 0.25, x: j < shown ? 0 : 8 }} transition={{ duration: 0.4, ease: EASE }} className="flex items-center gap-2.5 rounded-xl bg-white p-2 ring-1 ring-black/5">
            <span className={cn("rounded-md px-2 py-1 text-[10px] font-extrabold tracking-wide", c)}>{t}</span>
            <span className="flex-1 truncate text-[13px] font-medium text-ink">{v}</span>
            <span className={cn("grid size-6 place-items-center rounded-md transition-colors", j < shown ? "bg-ink text-white" : "bg-canvas text-transparent")}><Check className="size-3.5" strokeWidth={3} /></span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

function IdeasMini() {
  const { ref, i } = useLoop(3, 1600);
  const cols = ["Idea", "Scripting", "Ready"];
  return (
    <div ref={ref} className="relative grid h-full grid-cols-3 gap-2">
      {cols.map((c) => (
        <div key={c} className="rounded-2xl bg-canvas p-2">
          <p className="px-1 text-[11px] font-semibold text-ink/50">{c}</p>
          <div className="mt-1.5 h-10 rounded-lg bg-white/60" />
          <div className="mt-1.5 h-10 rounded-lg bg-white/60" />
        </div>
      ))}
      <motion.div className="absolute top-8 w-[calc((100%-1rem)/3-1rem)] rounded-xl bg-white p-2.5 shadow-lg ring-1 ring-black/5" animate={{ left: `calc(${i} * (100% + 0.5rem) / 3 + 0.5rem)`, rotate: [0, -4, 0] }} transition={{ duration: 0.7, ease: EASE }}>
        <p className="text-[12px] font-semibold leading-tight text-ink">Goa myths reel</p>
        <p className="mt-1 text-[10px] text-ink/50">{["Hook: “Goa is NOT…”", "Script · 45 s · Hinglish", "Ready to shoot"][i]}</p>
      </motion.div>
    </div>
  );
}

function LinkMini() {
  const { ref, i } = useLoop(2, 3000);
  const C = 2 * Math.PI * 34;
  return (
    <div ref={ref} className="flex h-full flex-col justify-between gap-4">
      <div className="flex items-center gap-4">
        <span className="h-24 w-16 shrink-0 rounded-xl bg-gradient-to-b from-sky via-violet to-ink" />
        <svg viewBox="0 0 80 80" className="size-24 -rotate-90">
          <circle cx="40" cy="40" r="34" fill="none" stroke="#eceef2" strokeWidth="10" />
          {[[0.3, "#6E56CF", 0], [0.27, "#8BC34A", 0.3], [0.17, "#F2994A", 0.57]].map(([f, c, o], j) => (
            <motion.circle key={`${i}-${j}`} cx="40" cy="40" r="34" fill="none" stroke={c as string} strokeWidth="10" strokeDasharray={`${(f as number) * C} ${C}`} initial={{ strokeDashoffset: (f as number) * C }} animate={{ strokeDashoffset: 0 }} transition={{ duration: 0.8, delay: j * 0.25 }} style={{ rotate: (o as number) * 360, transformOrigin: "40px 40px" }} />
          ))}
        </svg>
        <div className="text-[12px] leading-relaxed text-ink/60"><p><span className="font-bold text-ink">1.9×</span> their usual</p><p><span className="font-bold text-ink">30%</span> positive</p><p><span className="font-bold text-ink">1.3 s</span> to the hook</p></div>
      </div>
      <div>
        <div className="flex h-7 overflow-hidden rounded-lg text-[10px] font-bold text-white">
          {[["Hook", 8, "bg-violet"], ["Setup", 25, "bg-sky"], ["Proof", 40, "bg-orange"], ["Payoff", 17, "bg-[#2f9e57]"], ["Ask", 10, "bg-lime text-ink"]].map(([k, w, c], j) => (
            <motion.span key={`${i}-${k}`} className={cn("grid place-items-center overflow-hidden", c as string)} initial={{ width: 0 }} animate={{ width: `${w}%` }} transition={{ delay: j * 0.12, duration: 0.5 }}>{k}</motion.span>
          ))}
        </div>
      </div>
    </div>
  );
}

function ResearchMini() {
  const { ref, i } = useLoop(5, 900);
  const src = ["Kofluence report", "Brand rate guides", "Creator surveys"];
  return (
    <div ref={ref}>
      <p className="flex items-center gap-2 rounded-2xl bg-ink px-3.5 py-2.5 text-[13px] text-white"><Mic className="size-3.5 shrink-0 text-lime" />Brands 50K wale travel creators ko ek reel ka kitna dete hain?</p>
      <p className="mt-3 text-[14px] leading-snug text-ink">A 50K travel creator usually gets <b>₹15K–40K</b> a reel<sup className="text-violet">[1]</sup>, more with usage rights<sup className="text-violet">[2]</sup>.</p>
      <ul className="mt-3 space-y-1.5">
        {src.map((s, j) => (
          <motion.li key={s} animate={{ opacity: j < i ? 1 : 0, y: j < i ? 0 : 6 }} transition={{ duration: 0.35 }} className="flex items-center gap-2 text-[12px] text-ink/65">
            <span className="grid size-5 place-items-center rounded-md bg-violet-soft text-[10px] font-bold text-violet">{j + 1}</span>{s}
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

const STAGES = ["Lead", "Talks", "Confirmed", "Live", "Paid"];
function DealMini() {
  const { ref, i } = useLoop(STAGES.length + 1, 1100);
  const at = Math.min(i, STAGES.length - 1);
  return (
    <div ref={ref} className="grid h-full gap-4 md:grid-cols-[1.2fr_1fr]">
      <div className="rounded-2xl bg-canvas p-4">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-[#2e86a6] text-sm font-bold text-white">ZO</span>
          <div className="min-w-0 flex-1"><p className="font-semibold text-ink">Zostel</p><p className="text-[13px] text-ink/55">2 reels · stay + stories</p></div>
          <p className="text-[18px] font-bold text-ink">₹45,000</p>
        </div>
        <div className="mt-4 flex gap-1">
          {STAGES.map((s, j) => <div key={s} className="flex-1"><motion.div className="h-1.5 rounded-full" animate={{ backgroundColor: j <= at ? (at === 4 ? "#2f9e57" : "#0b0b0f") : "#dfe1e6" }} transition={{ duration: 0.3 }} /><p className={cn("mt-1 text-[10px] font-medium", j === at ? "text-ink" : "text-ink/40")}>{s}</p></div>)}
        </div>
        <div className="mt-3 flex items-center justify-between text-[13px]">
          <span className="text-ink/55">Next: {["reply to Ankit", "send rate card", "draft 16 Dec", "invoice #017 sent", "paid 30 Dec"][at]}</span>
          <AnimatePresence mode="wait"><motion.span key={at === 4 ? "paid" : at === 3 ? "unpaid" : "open"} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className={cn("rounded-full px-2.5 py-0.5 text-[12px] font-bold", at === 4 ? "bg-success-soft text-success" : at === 3 ? "bg-orange-soft text-[#b4600f]" : "bg-white text-ink/50")}>{at === 4 ? "Paid ✓" : at === 3 ? "Unpaid" : STAGES[at]}</motion.span></AnimatePresence>
        </div>
      </div>
      <div className="flex flex-col justify-center gap-2.5">
        <p className="flex items-center gap-2 rounded-2xl bg-ink px-3.5 py-2.5 text-[13px] text-white"><Mic className="size-3.5 shrink-0 text-lime" />{["“Zostel ne DM kiya”", "“45K bola unhone”", "“haan bola, draft 16 Dec”", "“live ho gaya, invoice bhejo”", "“payment aa gaya”"][at]}</p>
        <p className="text-[13px] leading-snug text-ink/55">Every sentence moves the deal, dates it and logs it. No spreadsheet, no digging through DMs.</p>
      </div>
    </div>
  );
}

function CalendarMini() {
  const { ref, i } = useLoop(2, 2400);
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return (
    <div ref={ref}>
      <div className="grid grid-cols-7 gap-1">
        {days.map((d, j) => <div key={d} className={cn("rounded-xl py-2 text-center text-[11px] font-semibold", j === (i ? 5 : 4) ? "bg-ink text-white" : "bg-white text-ink/60 ring-1 ring-black/5")}>{d}<span className="mt-1 flex justify-center gap-0.5"><span className={cn("size-1 rounded-full", j === 1 || j === (i ? 5 : 4) ? "bg-violet" : "bg-transparent")} /><span className={cn("size-1 rounded-full", j === 2 ? "bg-orange" : "bg-transparent")} /></span></div>)}
      </div>
      <motion.div layout className="relative mt-3 h-20">
        <motion.div className="absolute w-[calc(100%/7*3)] rounded-xl border-l-4 border-violet bg-violet-soft p-2" animate={{ left: i ? "calc(100% / 7 * 4)" : "calc(100% / 7 * 3)" }} transition={{ type: "spring", stiffness: 180, damping: 20 }}>
          <p className="text-[12px] font-semibold text-ink">Goa series #2</p><p className="text-[10px] text-ink/55">{i ? "Sat · 10:00" : "Fri · 19:00"}</p>
        </motion.div>
      </motion.div>
      <p className="flex items-center gap-2 rounded-xl bg-ink px-3 py-2 text-[12px] text-white"><Mic className="size-3.5 text-lime" />“Move Friday&rsquo;s reel to Saturday morning”</p>
    </div>
  );
}

/** Every feature, each shown working rather than described. */
export function Bento() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-24">
      <SectionHead pill="Features" title="Everything a creator types today, now said" sub="Analytics, research, ideas, scripts, brand deals and your calendar. One mic in front of all of it." />
      <div className="mt-14 grid gap-4 lg:grid-cols-6">
        <Card className="lg:col-span-3" icon={ChartColumn} tone="bg-violet-soft text-violet" title="Ask your page anything" body="Your own conditions, answered in one line, with the numbers and the reels behind them."><AskMini /></Card>
        <Card className="lg:col-span-3" icon={Brain} tone="bg-lime-soft text-[#3f5a00]" title="Brain dump, sorted" body="Ramble for a minute. Get ideas, plans, to-dos and research asks to tick and keep."><DumpMini /></Card>
        <Card className="lg:col-span-2" icon={Lightbulb} tone="bg-orange-soft text-[#b4600f]" title="Ideas and scripts" body="A board sorted for shooting. Scripts in Hinglish, Hindi or English, edited by voice."><IdeasMini /></Card>
        <Card className="lg:col-span-2" icon={Link2} tone="bg-sky-soft text-sky" title="Link Lab" body="Paste any reel or profile. See the hook, the comments and how it stacks up against yours."><LinkMini /></Card>
        <Card className="lg:col-span-2" icon={Globe} tone="bg-violet-soft text-violet" title="Web research" body="Rates, rules and trends from the web, with every point cited."><ResearchMini /></Card>
        <Card className="lg:col-span-4" icon={IndianRupee} tone="bg-orange-soft text-[#b4600f]" title="Brand deals, without the spreadsheet" body="Pipeline, payments, invoices, contacts and a rate card, all filed from what you say."><DealMini /></Card>
        <Card className="lg:col-span-2" dashed icon={CalendarClock} tone="bg-sky-soft text-sky" title="Calendar" body="Posts, shoots and deal dates together. Move anything by saying so."><CalendarMini /></Card>
      </div>
    </section>
  );
}
