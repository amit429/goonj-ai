"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, Loader2, Mic, Square, X } from "lucide-react";
import { toast } from "sonner";
import { useAsk } from "@/components/ask/ask-provider";
import { START_VOICE_EVENT, useVoiceTarget } from "@/components/voice/voice-target";
import { Waveform } from "@/components/voice/voice-button";
import { useVoiceInput, type SpeechEngine } from "@/hooks/use-voice-input";
import { languageLabel, type Transcript } from "@/lib/voice/transcript";
import { cn } from "@/lib/utils";

const SUGGESTIONS = ["Why did my last reel flop?", "Kab post karun?", "Kaunsa format chal raha hai?"];
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function isTyping(el: EventTarget | null) {
  const n = el as HTMLElement | null;
  return !!n && (n.tagName === "INPUT" || n.tagName === "TEXTAREA" || n.isContentEditable);
}

/** The black bar on every page: hold Space or tap the mic; Aa types instead. */
export function VoiceBar({ engine, dictionary }: { engine: SpeechEngine; dictionary: string[] }) {
  const ask = useAsk();
  const page = useVoiceTarget();
  const busy = page ? page.busy : ask.busy;
  const onAsk = usePathname().startsWith("/ask"); // Ask has its own suggestions
  const [draft, setDraft] = useState<Transcript | null>(null);
  const [editing, setEditing] = useState(false);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const holdRef = useRef(false);

  const voice = useVoiceInput({
    engine,
    dictionary,
    onTranscript: (t) => {
      setDraft(t);
      setText(t.clean || t.raw);
      setEditing(false);
    },
  });
  const recording = voice.state === "recording";
  const working = voice.state === "transcribing" || voice.state === "requesting";

  useEffect(() => {
    if (voice.state === "error" && voice.error) {
      toast.error(voice.error);
      voice.reset();
    }
  }, [voice]);

  const submit = useCallback(
    (value: string, via: "voice" | "typed") => {
      const clean = value.trim();
      if (!clean || busy) return;
      if (page) void page.onSubmit(clean);
      else {
        ask.send(clean, {
          via,
          ...(via === "voice" && draft ? { raw: draft.raw } : {}),
          ...(via === "voice" && draft ? { durationS: draft.durationS, language: languageLabel(draft.lang, draft.mixed), fillersRemoved: draft.fillersRemoved, corrections: draft.corrections } : {}),
        });
      }
      setDraft(null); setText(""); setTyping(false); setEditing(false);
    },
    [busy, draft, ask, page],
  );

  // Hold Space (outside text fields) to talk; release to stop. Esc cancels.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "Escape") { voice.cancel(); setDraft(null); setTyping(false); return; }
      if (e.code !== "Space" || e.repeat || isTyping(e.target) || draft || busy) return;
      e.preventDefault();
      holdRef.current = true;
      void voice.start();
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== "Space" || !holdRef.current) return;
      holdRef.current = false;
      voice.stop();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [voice, draft, busy]);

  // Buttons elsewhere on the page (e.g. "Speak an idea") can start the mic.
  useEffect(() => {
    const go = () => { if (!busy && !draft) void voice.start(); };
    window.addEventListener(START_VOICE_EVENT, go);
    return () => window.removeEventListener(START_VOICE_EVENT, go);
  }, [voice, busy, draft]);

  const hint = engine === "gemini" ? "Auto · Hinglish" : "Browser speech · Hindi";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-40 flex justify-center px-4 lg:bottom-6 lg:left-[276px] print:hidden">
      <div className="pointer-events-auto flex w-full max-w-[680px] flex-col items-stretch gap-3">
        {draft && (
          <div className="rounded-2xl bg-white p-4 shadow-xl ring-1 ring-border">
            <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="rounded-full bg-lime-soft px-2 py-0.5 font-semibold text-[#3f5a00]">Clean transcript</span>
              {draft.fillersRemoved} fillers removed · {draft.corrections} correction{draft.corrections === 1 ? "" : "s"} applied
            </p>
            {editing ? (
              <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} rows={3} className="mt-2 w-full resize-none rounded-xl border border-border p-3 text-[15px] outline-none focus:border-ink" />
            ) : (
              <p className="mt-2 text-[17px] leading-snug text-ink">{text}</p>
            )}
            <div className="mt-3 flex justify-end gap-2">
              <button onClick={() => setDraft(null)} className="rounded-lg px-3 py-2 text-sm text-muted-foreground hover:text-ink">Discard</button>
              <button onClick={() => setEditing((v) => !v)} className="rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent">{editing ? "Done" : "Edit"}</button>
              <button onClick={() => submit(text, "voice")} disabled={busy || !text.trim()} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Send</button>
            </div>
          </div>
        )}

        {(page || !onAsk) && !draft && !recording && !working && !typing && (
          <div className="hidden flex-wrap justify-center gap-2 lg:flex">
            {(page ? page.suggestions : SUGGESTIONS).map((s) => (
              <button key={s} onClick={() => (page ? void page.onSubmit(s) : ask.send(s))} disabled={busy} className="rounded-full border border-border bg-white px-3.5 py-1.5 text-sm text-ink shadow-sm hover:bg-accent disabled:opacity-50">{s}</button>
            ))}
          </div>
        )}

        <div className="flex items-center gap-3 rounded-full bg-ink py-2.5 pl-5 pr-2.5 text-white shadow-2xl">
          {recording ? (
            <>
              <span className="size-2.5 shrink-0 animate-pulse rounded-full bg-red-500" />
              <Waveform level={voice.level} />
              <span className="min-w-0 flex-1 truncate text-sm text-white/85">{voice.liveText || "Listening…"}</span>
              <span className="font-mono text-xs tabular-nums text-white/60">{fmt(voice.elapsed)}</span>
              <span className="hidden rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-ink sm:block">Release to send</span>
            </>
          ) : working ? (
            <span className="flex flex-1 items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin text-lime" />Cleaning up what you said…</span>
          ) : typing ? (
            <form className="flex flex-1 items-center gap-2" onSubmit={(e) => { e.preventDefault(); submit(text, "typed"); }}>
              <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={page?.typePlaceholder ?? "Type your question…"} className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-white/50" />
              <button type="submit" disabled={!text.trim() || busy} className="rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-ink disabled:opacity-50">Send</button>
              <button type="button" aria-label="Close typing" onClick={() => { setTyping(false); setText(""); }}><X className="size-4 text-white/60" /></button>
            </form>
          ) : (
            <p className="flex-1 truncate text-[15px] text-white/90">
              {busy ? (page?.busyText ?? "Goonj is answering…") : <>{page?.placeholder ?? "Ask this page anything"} — hold <kbd className="kbd">Space</kbd> or tap the mic</>}
            </p>
          )}
          {!recording && !working && !typing && <span className="hidden text-xs text-white/60 sm:block">{hint}</span>}
          {!recording && !typing && (
            <button onClick={() => { setTyping(true); setDraft(null); setText(""); }} aria-label="Type instead" className="grid size-10 place-items-center rounded-full border border-white/25 text-white hover:bg-white/10"><Keyboard className="size-4" /></button>
          )}
          <button
            onClick={recording ? voice.stop : () => void voice.start()}
            disabled={working || busy}
            aria-label={recording ? "Stop recording" : "Start recording"}
            aria-pressed={recording}
            className={cn("grid size-12 shrink-0 place-items-center rounded-full transition-colors disabled:opacity-60", recording ? "bg-white text-ink" : "bg-lime text-ink hover:bg-lime/85")}
          >
            {recording ? <Square className="size-4 fill-current" /> : <Mic className="size-5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
