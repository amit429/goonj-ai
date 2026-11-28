"use client";

import { useEffect } from "react";
import { Loader2, Mic, Square } from "lucide-react";
import { toast } from "sonner";
import { useVoiceInput, type SpeechEngine } from "@/hooks/use-voice-input";
import type { Transcript } from "@/lib/voice/transcript";
import { cn } from "@/lib/utils";

const BAR_SHAPE = [0.35, 0.6, 0.9, 0.55, 1, 0.7, 0.45, 0.85, 0.5, 0.75, 0.4, 0.65];

export function Waveform({ level, className }: { level: number; className?: string }) {
  return (
    <span aria-hidden className={cn("flex h-6 items-center gap-[3px]", className)}>
      {BAR_SHAPE.map((shape, i) => (
        <span
          key={i}
          className="w-[3px] rounded-full bg-lime transition-[height] duration-75"
          style={{ height: `${Math.max(12, Math.min(100, (0.25 + level * 1.4) * shape * 100))}%` }}
        />
      ))}
    </span>
  );
}

function formatClock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

type VoiceButtonProps = {
  engine: SpeechEngine;
  onTranscript: (transcript: Transcript) => void;
  dictionary?: string[];
  size?: "md" | "lg";
  /** Accessible name when idle. */
  label?: string;
  className?: string;
  /** Where the live pill appears relative to the button. */
  pillPlacement?: "top" | "bottom";
};

/**
 * Tap to start, tap again to stop (works the same on phone and desktop).
 * While recording, a pill shows the waveform, live words and the timer.
 */
export function VoiceButton({
  engine,
  onTranscript,
  dictionary,
  size = "md",
  label = "Say it",
  className,
  pillPlacement = "bottom",
}: VoiceButtonProps) {
  const voice = useVoiceInput({ engine, dictionary, onTranscript });
  const { state, error, reset } = voice;

  useEffect(() => {
    if (state === "error" && error) {
      toast.error(error);
      reset();
    }
  }, [state, error, reset]);

  const recording = state === "recording";
  const busy = state === "requesting" || state === "transcribing";

  return (
    <div className={cn("relative inline-flex", className)}>
      <button
        type="button"
        onClick={recording ? voice.stop : voice.start}
        disabled={busy}
        aria-label={recording ? "Stop recording" : state === "transcribing" ? "Writing it up" : label}
        aria-pressed={recording}
        className={cn(
          "grid shrink-0 place-items-center rounded-2xl transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lime/50 disabled:opacity-80",
          size === "lg" ? "size-16" : "size-[52px]",
          recording ? "bg-ink text-lime ring-4 ring-lime/40" : "bg-lime text-ink hover:bg-lime/85",
        )}
      >
        {busy ? (
          <Loader2 className="size-5 animate-spin" />
        ) : recording ? (
          <Square className="size-4 fill-current" />
        ) : (
          <Mic className={size === "lg" ? "size-6" : "size-5"} />
        )}
      </button>

      {(recording || state === "transcribing") && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "absolute right-0 z-40 flex w-[min(22rem,80vw)] items-center gap-3 rounded-full bg-ink py-2.5 pl-4 pr-3 text-white shadow-xl",
            pillPlacement === "top" ? "bottom-[calc(100%+0.75rem)]" : "top-[calc(100%+0.75rem)]",
          )}
        >
          {recording ? (
            <>
              <span className="size-2.5 shrink-0 animate-pulse rounded-full bg-red-500" />
              <Waveform level={voice.level} />
              <span className="min-w-0 flex-1 truncate text-sm text-white/85">
                {voice.liveText || "Listening…"}
              </span>
              <span className="font-mono text-xs tabular-nums text-white/60">{formatClock(voice.elapsed)}</span>
            </>
          ) : (
            <span className="flex items-center gap-2 text-sm">
              <Loader2 className="size-4 animate-spin text-lime" />
              Cleaning up what you said…
            </span>
          )}
        </div>
      )}
    </div>
  );
}
