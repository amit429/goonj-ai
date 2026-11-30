"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { CalendarClock, IndianRupee, Keyboard, ListChecks, Loader2, Mic, PencilLine, Square, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useAsk } from "@/components/ask/ask-provider";
import { START_VOICE_EVENT, useVoiceTarget } from "@/components/voice/voice-target";
import { Waveform } from "@/components/voice/voice-button";
import { LanguageChip } from "@/components/language/language-picker";
import { useVoiceInput, type SpeechEngine } from "@/hooks/use-voice-input";
import { highlight, pickups, type Pickup } from "@/lib/voice/pickups";
import { languageLabel, type Transcript } from "@/lib/voice/transcript";
import { cn } from "@/lib/utils";

type Mode = "auto" | "ask" | "dump";
const MODES: { id: Mode; label: string }[] = [{ id: "auto", label: "Auto" }, { id: "ask", label: "Ask" }, { id: "dump", label: "Dump" }];
const CHIP: Record<Pickup["kind"], { icon: typeof Mic; cls: string }> = {
  calendar: { icon: CalendarClock, cls: "bg-[#2b1b63] text-[#c9bdf5]" },
  deal: { icon: IndianRupee, cls: "bg-[#4a2210] text-[#f6b27a]" },
  idea: { icon: PencilLine, cls: "bg-[#22400a] text-lime" },
  todo: { icon: ListChecks, cls: "bg-[#0e3a49] text-[#8bd8ef]" },
};
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const isPhone = () => typeof window !== "undefined" && !window.matchMedia("(min-width: 1024px)").matches;

/**
 * The phone's full-screen voice capture: talk, watch your words and what Goonj is picking up,
 * tap stop. Auto lets Goonj decide; Ask and Dump force it. On a page that listens for its own
 * kind of speech (deals, ideas…), Auto sends it there.
 */
export function MobileVoiceSheet({ engine, dictionary }: { engine: SpeechEngine; dictionary: string[] }) {
  const ask = useAsk();
  const page = useVoiceTarget();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("auto");
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState("");
  const [sending, setSending] = useState(false);
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const pending = useRef<Mode>("auto");

  const route = useCallback((text: string, meta: { via: "voice" | "typed" } & Partial<Transcript> & Record<string, unknown>) => {
    const m = pending.current;
    if (m === "auto" && page) return void page.onSubmit(text);
    ask.send(text, meta as never, undefined, m === "auto" ? undefined : m);
  }, [ask, page]);

  const close = useCallback(() => { setOpen(false); setTyping(false); setTyped(""); setSending(false); }, []);

  const voice = useVoiceInput({
    engine,
    dictionary,
    onTranscript: (t) => {
      route(t.clean || t.raw, { via: "voice", raw: t.raw, durationS: t.durationS, language: languageLabel(t.lang, t.mixed), fillersRemoved: t.fillersRemoved, corrections: t.corrections } as never);
      close();
    },
  });
  const recording = voice.state === "recording";
  const working = voice.state === "transcribing" || voice.state === "requesting" || sending;

  useEffect(() => {
    if (voice.state !== "error" || !voice.error) return;
    // No mic, blocked, or nothing heard: say why, and let them type it instead.
    toast.error(voice.error);
    voice.reset();
    const t = setTimeout(() => setTyping(true), 0);
    return () => clearTimeout(t);
  }, [voice]);

  // Anything on the page can ask for the mic ("Speak an idea", the middle button).
  useEffect(() => {
    const go = (e: Event) => {
      if (!isPhone()) return;
      const want = (e as CustomEvent<{ mode?: Mode }>).detail?.mode;
      setMode(want ?? "auto"); pending.current = want ?? "auto";
      setOpen(true); setTyping(false);
      void voice.start();
    };
    window.addEventListener(START_VOICE_EVENT, go);
    return () => window.removeEventListener(START_VOICE_EVENT, go);
  }, [voice]);

  useEffect(() => { pending.current = mode; }, [mode]);

  const cancel = () => { voice.cancel(); close(); };
  const send = () => {
    const t = typed.trim();
    if (!t) return;
    setSending(true);
    route(t, { via: "typed" });
    close();
  };

  const live = voice.liveText || "";
  const chips = pickups(live || typed);
  const pieces = highlight(live);

  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog" aria-modal="true" aria-label="Talk to Goonj"
          className="fixed inset-0 z-[80] flex flex-col bg-[#0b0b0f] px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] text-white"
          initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          <header className="flex items-center justify-between">
            <button onClick={cancel} aria-label="Close" className="grid size-11 place-items-center rounded-2xl bg-white/10 active:bg-white/15"><X className="size-5" /></button>
            <div role="tablist" aria-label="What this is" className="flex rounded-2xl bg-white/10 p-1">
              {MODES.map((m) => (
                <button key={m.id} role="tab" aria-selected={mode === m.id} onClick={() => setMode(m.id)} className={cn("rounded-xl px-4 py-2 text-[15px] font-semibold transition-colors", mode === m.id ? "bg-lime text-ink" : "text-white/60")}>{m.label}</button>
              ))}
            </div>
          </header>

          <div className="mt-8 flex min-h-0 flex-1 flex-col overflow-y-auto">
            <div className="flex items-center justify-between gap-2"><p className="flex items-center gap-2 text-sm text-white/60" aria-live="polite">
              {recording ? <><span className="size-2.5 animate-pulse rounded-full bg-red-500" />Listening<span className="font-mono tabular-nums">· {fmt(voice.elapsed)}</span></> : working ? <><Loader2 className="size-4 animate-spin text-lime" />Cleaning up what you said…</> : typing ? "Type it" : "Getting the mic ready…"}
            </p>{!recording && !working && <LanguageChip dark side="bottom" contentClassName="z-[90]" />}</div>
            {typing ? (
              <textarea
                autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} rows={6} aria-label="What do you want to say?"
                placeholder="Type what you would have said…"
                className="mt-4 w-full flex-1 resize-none bg-transparent text-[26px] font-medium leading-snug outline-none placeholder:text-white/30"
              />
            ) : (
              <p className="mt-4 text-[28px] font-semibold leading-[1.25] tracking-tight" data-testid="live-words">
                {live ? pieces.map((p, i) => <span key={i} className={cn(p.hot && "text-lime", p.struck && "text-white/35 line-through")}>{p.text}</span>) : <span className="text-white/30">{recording ? "Say it the way you would to a friend…" : ""}</span>}
                {recording && <span className="ml-0.5 inline-block h-7 w-0.5 translate-y-1 animate-pulse bg-white/70" />}
              </p>
            )}
          </div>

          <section aria-label="Picking up" className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <p className="text-xs font-bold uppercase tracking-[0.1em] text-white/50">Picking up</p>
            <div className="mt-2.5 flex min-h-8 flex-wrap gap-2">
              {chips.length === 0 ? <span className="text-sm text-white/40">Dates, deals, ideas and to-dos show up here as you talk.</span> : chips.map((c) => {
                const { icon: Icon, cls } = CHIP[c.kind];
                return <motion.span layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} key={c.kind + c.text} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold", cls)}><Icon className="size-3.5" />{c.text}</motion.span>;
              })}
            </div>
          </section>

          {typing ? (
            <div className="mt-5 flex gap-3">
              <button onClick={() => { setTyping(false); setTyped(""); void voice.start(); }} className="grid size-14 shrink-0 place-items-center rounded-full bg-white/10" aria-label="Use the mic instead"><Mic className="size-5" /></button>
              <button onClick={send} disabled={!typed.trim()} className="h-14 flex-1 rounded-full bg-lime text-base font-bold text-ink disabled:opacity-40">Send</button>
            </div>
          ) : (
            <>
              <div className="mt-4 flex justify-center"><Waveform level={recording ? voice.level : 0} className="h-12 gap-1 [&>span]:w-1" /></div>
              <div className="mt-4 flex items-center justify-center gap-7">
                <button onClick={cancel} aria-label="Discard" className="grid size-14 place-items-center rounded-full bg-white/10 active:bg-white/15"><Trash2 className="size-5 text-white/80" /></button>
                <span className="relative grid size-[104px] place-items-center">
                  {recording && <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-lime/15 [animation-duration:2s]" />}
                  <span aria-hidden className="absolute inset-2 rounded-full bg-lime/20" />
                  <button onClick={() => voice.stop()} disabled={!recording} aria-label="Stop and send" className="relative grid size-[76px] place-items-center rounded-full bg-lime text-ink shadow-[0_0_40px_rgb(207_242_106/0.35)] transition-transform active:scale-95 disabled:opacity-60">
                    {working ? <Loader2 className="size-7 animate-spin" /> : <Square className="size-7 fill-ink" />}
                  </button>
                </span>
                <button onClick={() => { voice.cancel(); setTyping(true); }} aria-label="Type instead" className="grid size-14 place-items-center rounded-full bg-white/10 active:bg-white/15"><Keyboard className="size-5 text-white/80" /></button>
              </div>
              <p className="mt-4 text-center text-sm text-white/45">Tap <Square className="inline size-3 fill-white/45 align-[-1px]" /> to stop · Goonj cleans it up and files it</p>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
