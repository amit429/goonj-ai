"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useOptionalLanguage } from "@/components/language/language-provider";
import { cleanTranscript } from "@/lib/voice/clean";
import type { Transcript } from "@/lib/voice/transcript";

/**
 * Voice in, clean text out — the recorder every screen shares.
 *
 * - Records Opus (~32 kbps) with MediaRecorder and sends it to
 *   /api/voice/transcribe (Gemini) when the server has a key.
 * - Meanwhile the browser's SpeechRecognition shows live words as a preview;
 *   with no key, its final text (cleaned by rules) is the transcript.
 */

export type VoiceState = "idle" | "requesting" | "recording" | "transcribing" | "error";
export type SpeechEngine = "gemini" | "browser";

type Options = {
  engine: SpeechEngine;
  /** Recognition language for the live preview and the browser-only path. Defaults to the user's chosen language. */
  lang?: string;
  dictionary?: string[];
  maxSeconds?: number;
  onTranscript: (transcript: Transcript) => void;
};

// Minimal Web Speech API typing (not in every TS lib.dom).
type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Loudest input level (0–1) below which a recording counts as silence. */
const SILENCE_PEAK = 0.08;

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((t) =>
    MediaRecorder.isTypeSupported(t),
  );
}

export function voiceSupport(engine: SpeechEngine): { ok: boolean; reason?: string } {
  if (typeof window === "undefined") return { ok: true };
  if (!navigator.mediaDevices?.getUserMedia) return { ok: false, reason: "This browser can't record audio." };
  if (engine === "browser" && !recognitionCtor()) {
    return { ok: false, reason: "Voice works in Chrome or Edge here. You can type instead." };
  }
  return { ok: true };
}

export function useVoiceInput({ engine, lang: langOption, dictionary, maxSeconds = 600, onTranscript }: Options) {
  // The language they chose (Settings, the voice bar or the account menu) sets what the browser listens for.
  const language = useOptionalLanguage()?.language;
  const languageId = language?.id;
  const lang = langOption ?? language?.locale ?? "hi-IN";
  const [state, setState] = useState<VoiceState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const [liveText, setLiveText] = useState("");

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<Recognition | null>(null);
  const finalTextRef = useRef("");
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef(0);
  const cancelledRef = useRef(false);
  const peakRef = useRef(0);
  const onTranscriptRef = useRef(onTranscript);
  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  const teardown = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    timerRef.current = null;
    rafRef.current = null;
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    setLevel(0);
  }, []);

  useEffect(() => teardown, [teardown]);

  const finishWithBrowserText = useCallback(
    (durationS: number) => {
      const raw = finalTextRef.current.trim() || liveText.trim();
      if (!raw) {
        setState("error");
        setError("Didn't catch that. Try again, a little closer to the mic.");
        return;
      }
      const { clean, fillersRemoved, corrections } = cleanTranscript(raw);
      setState("idle");
      onTranscriptRef.current({
        raw,
        clean,
        lang: lang,
        mixed: languageId ? languageId === "hinglish" : lang === "hi-IN",
        fillersRemoved,
        corrections,
        engine: "browser",
        durationS,
      });
    },
    [lang, languageId, liveText],
  );

  const upload = useCallback(
    async (blob: Blob, durationS: number) => {
      setState("transcribing");
      const form = new FormData();
      form.append("audio", blob, "voice-note");
      form.append("durationS", String(Math.round(durationS)));
      if (dictionary?.length) form.append("dictionary", dictionary.join(","));
      try {
        const res = await fetch("/api/voice/transcribe", { method: "POST", body: form });
        if (res.ok) {
          const { transcript } = (await res.json()) as { transcript: Transcript };
          if (transcript.clean.trim()) {
            setState("idle");
            onTranscriptRef.current(transcript);
            return;
          }
        }
      } catch {
        // fall through to the browser's words
      }
      finishWithBrowserText(durationS);
    },
    [dictionary, finishWithBrowserText],
  );

  const start = useCallback(async () => {
    const support = voiceSupport(engine);
    if (!support.ok) {
      setState("error");
      setError(support.reason ?? "Voice isn't available here.");
      return;
    }
    setError(null);
    setLiveText("");
    finalTextRef.current = "";
    cancelledRef.current = false;
    peakRef.current = 0;
    setState("requesting");

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
      });
    } catch {
      setState("error");
      setError("Microphone is blocked. Allow it in the address bar, or type instead.");
      return;
    }
    streamRef.current = stream;

    // Level meter for the waveform.
    try {
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(analyser);
      audioCtxRef.current = ctx;
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
        peakRef.current = Math.max(peakRef.current, peak / 64);
        setLevel(Math.min(1, peak / 64));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // The meter is decoration; recording still works without it.
    }

    // Live words (and the transcript itself in no-key mode).
    const Ctor = recognitionCtor();
    if (Ctor) {
      const rec = new Ctor();
      rec.lang = lang;
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (e) => {
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) finalTextRef.current += `${r[0].transcript} `;
          else interim += r[0].transcript;
        }
        setLiveText(`${finalTextRef.current}${interim}`.trim());
      };
      rec.onerror = () => {};
      // Chrome ends recognition after silences; keep it going while recording.
      rec.onend = () => {
        if (recognitionRef.current === rec && recorderRef.current?.state === "recording") {
          try {
            rec.start();
          } catch {}
        }
      };
      recognitionRef.current = rec;
      try {
        rec.start();
      } catch {}
    }

    const mimeType = pickMimeType();
    const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32_000 });
    chunksRef.current = [];
    recorder.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
    recorder.onstop = () => {
      const durationS = (Date.now() - startedAtRef.current) / 1000;
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
      teardown();
      if (cancelledRef.current) {
        setState("idle");
        return;
      }
      // The mic never picked up anything above room noise: nothing was said.
      if (peakRef.current < SILENCE_PEAK && !finalTextRef.current.trim()) {
        setState("error");
        setError("Didn't hear anything. Check your mic and try again.");
        return;
      }
      if (durationS < 0.6) {
        setState("error");
        setError("That was very short. Hold the mic a little longer.");
        return;
      }
      if (engine === "gemini") void upload(blob, durationS);
      else finishWithBrowserText(durationS);
    };
    recorderRef.current = recorder;
    recorder.start(250);
    startedAtRef.current = Date.now();
    setElapsed(0);
    setState("recording");
    timerRef.current = setInterval(() => {
      const secs = Math.floor((Date.now() - startedAtRef.current) / 1000);
      setElapsed(secs);
      if (secs >= maxSeconds) recorderRef.current?.stop();
    }, 250);
  }, [engine, lang, maxSeconds, teardown, upload, finishWithBrowserText]);

  const stop = useCallback(() => {
    const rec = recognitionRef.current;
    const stopRecorder = () => recorderRef.current?.state === "recording" && recorderRef.current.stop();
    if (engine === "browser" && rec) {
      // The words are the recogniser's, and it sends its last ones after you let go: wait for it to finish (at most 2 s).
      let done = false;
      const go = () => { if (!done) { done = true; stopRecorder(); } };
      rec.onend = go;
      setTimeout(go, 2000);
      rec.stop();
      return;
    }
    // With Gemini the audio is what counts; the recogniser only shows live words.
    rec?.stop();
    setTimeout(stopRecorder, 250);
  }, [engine]);

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    else teardown();
    setState("idle");
  }, [teardown]);

  const reset = useCallback(() => {
    setError(null);
    setState("idle");
  }, []);

  return { state, error, elapsed, level, liveText, start, stop, cancel, reset };
}
