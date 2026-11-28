"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, Loader2, Mic, MicOff } from "lucide-react";
import { finishOnboarding } from "@/actions/onboarding";
import { Button } from "@/components/ui/button";
import { VoiceButton } from "@/components/voice/voice-button";
import type { SpeechEngine } from "@/hooks/use-voice-input";
import { VOICE_EXAMPLES } from "@/lib/onboarding/catalogue";
import { languageLabel, type Transcript } from "@/lib/voice/transcript";
import { formatCompact } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PostTile } from "./post-tile";

type TopReel = { id: string; title: string; views: number; thumbnailUrl: string | null; permalink: string };
type MicState = "unknown" | "prompt" | "granted" | "denied";

const TAG_STYLE: Record<(typeof VOICE_EXAMPLES)[number]["tone"], string> = {
  violet: "bg-violet-soft text-violet",
  sky: "bg-sky-soft text-sky",
  orange: "bg-orange-soft text-[#b4600f]",
  lime: "bg-lime-soft text-[#3f5a00]",
};

function useMicrophone() {
  const [state, setState] = useState<MicState>("unknown");
  const [device, setDevice] = useState<string | null>(null);

  async function readDevice() {
    const devices = await navigator.mediaDevices?.enumerateDevices?.().catch(() => []);
    const mic = devices?.find((d) => d.kind === "audioinput" && d.label);
    setDevice(mic?.label.replace(/\s*\(.*\)$/, "") ?? null);
  }

  useEffect(() => {
    let cancelled = false;
    navigator.permissions
      ?.query({ name: "microphone" as PermissionName })
      .then((status) => {
        if (cancelled) return;
        const update = () => setState(status.state as MicState);
        update();
        status.onchange = update;
        if (status.state === "granted") void readDevice();
      })
      .catch(() => setState("prompt"));
    return () => {
      cancelled = true;
    };
  }, []);

  async function request() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setState("granted");
      await readDevice();
    } catch {
      setState("denied");
    }
  }

  return { state, device, request };
}

export function VoiceStep({ engine, topReels }: { engine: SpeechEngine; topReels: TopReel[] }) {
  const mic = useMicrophone();
  const [note, setNote] = useState<Transcript | null>(null);
  const [finishing, startFinish] = useTransition();
  const maxViews = Math.max(1, ...topReels.map((r) => r.views));

  return (
    <div className="grid grid-cols-1 items-center gap-10 py-6 lg:min-h-[70vh] lg:grid-cols-[0.9fr_1.1fr]">
      <section>
        <h1 className="text-5xl font-bold tracking-tight text-ink">Now just talk.</h1>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
          Tap the mic on any page. Ask a question, dump a thought, or say what you want changed. Goonj writes it up and
          files it — it never talks back.
        </p>

        <div className="surface mt-6 flex items-center gap-4 p-4">
          <span
            className={cn(
              "grid size-12 shrink-0 place-items-center rounded-xl",
              mic.state === "granted" ? "bg-success-soft text-success" : mic.state === "denied" ? "bg-destructive-soft text-destructive" : "bg-muted text-ink",
            )}
          >
            {mic.state === "granted" ? <Check className="size-5" strokeWidth={2.5} /> : mic.state === "denied" ? <MicOff className="size-5" /> : <Mic className="size-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-ink">
              {mic.state === "granted" ? "Microphone allowed" : mic.state === "denied" ? "Microphone blocked" : "Microphone"}
            </p>
            <p className="truncate text-sm text-muted-foreground">
              {mic.state === "granted"
                ? (mic.device ?? "Ready")
                : mic.state === "denied"
                  ? "Allow it from the address bar. You can always type instead."
                  : "Goonj only listens while you hold or tap the mic."}
            </p>
          </div>
          {mic.state !== "granted" && mic.state !== "denied" && (
            <Button variant="outline" onClick={() => void mic.request()}>
              Allow
            </Button>
          )}
        </div>

        <p className="mt-6 font-semibold text-ink">Try one of these</p>
        <ul className="mt-3 space-y-2">
          {VOICE_EXAMPLES.map((example) => (
            <li key={example.tag} className="surface flex items-center gap-3 px-4 py-3">
              <span className={cn("rounded-md px-2 py-0.5 text-xs font-bold uppercase", TAG_STYLE[example.tone])}>{example.tag}</span>
              <span className="text-[15px] text-ink">&ldquo;{example.text}&rdquo;</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="surface rounded-3xl p-5 shadow-[0_20px_60px_-30px_rgba(11,11,15,0.3)] sm:p-6" aria-live="polite">
        <div className="flex items-center gap-4">
          <VoiceButton engine={engine} size="lg" label="Record your first voice note" onTranscript={setNote} className="[&>button]:rounded-full" />
          <div>
            <p className="text-lg font-semibold text-ink">Your first voice note</p>
            <p className="font-mono text-sm text-muted-foreground">
              {note ? `0:${String(Math.round(note.durationS)).padStart(2, "0")} · ${languageLabel(note.lang, note.mixed)}` : "Tap the mic and say anything"}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-muted p-4">
            <p className="text-sm font-medium text-muted-foreground">{note ? "What you said" : "Example · what you say"}</p>
            <p className="mt-2 text-[15px] leading-relaxed text-ink/80">
              {note ? `"${note.raw}"` : "\"umm toh mere kaunse reels sabse zyada chale last month, matlab views mein, no no saves mein\""}
            </p>
          </div>
          <div className="rounded-2xl border border-lime bg-lime-soft p-4">
            <p className="text-sm font-medium text-[#3f5a00]">{note ? "What Goonj wrote" : "Example · what Goonj writes"}</p>
            <p className="mt-2 text-[15px] leading-relaxed text-ink">
              {note ? note.clean : "Which of my reels got the most saves last month?"}
            </p>
            {note && (
              <p className="mt-2 text-xs text-[#3f5a00]">
                {note.fillersRemoved} filler{note.fillersRemoved === 1 ? "" : "s"} removed · {note.corrections} correction
                {note.corrections === 1 ? "" : "s"} applied
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-border p-4">
          <p className="font-semibold text-ink">Your top 3 reels by views · last 30 days</p>
          {topReels.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No reels in the last 30 days yet.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {topReels.map((reel, i) => (
                <li key={reel.id}>
                  <a href={reel.permalink} target="_blank" rel="noreferrer" className="flex items-center gap-3">
                    <PostTile index={i} thumbnailUrl={reel.thumbnailUrl} className="size-9 shrink-0 rounded-lg" />
                    <span className="min-w-0 flex-1 truncate text-[15px] text-ink hover:underline">{reel.title}</span>
                    <span className="font-mono text-sm tabular-nums text-ink">{formatCompact(reel.views)}</span>
                    <span className="h-1.5 w-24 rounded-full bg-muted">
                      <span className="block h-full rounded-full bg-violet" style={{ width: `${(reel.views / maxViews) * 100}%` }} />
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Button size="xl" className="mt-5 w-full" onClick={() => startFinish(() => finishOnboarding())} disabled={finishing}>
          {finishing && <Loader2 className="animate-spin" />}
          Go to my home
        </Button>
      </section>
    </div>
  );
}
