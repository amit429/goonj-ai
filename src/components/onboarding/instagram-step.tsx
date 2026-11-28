"use client";

import { useState, useTransition } from "react";
import { AtSign, Check, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  confirmInstagram,
  handleFromVoice,
  lookupInstagram,
  type AccountPreview,
} from "@/actions/onboarding";
import { Avatar } from "@/components/shell/user-menu";
import { Button } from "@/components/ui/button";
import { VoiceButton } from "@/components/voice/voice-button";
import type { SpeechEngine } from "@/hooks/use-voice-input";
import { formatCompact } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PostTile } from "./post-tile";

type Props = {
  engine: SpeechEngine;
  liveLookup: boolean;
  sampleHandles: readonly string[];
  initialHandle: string | null;
};

export function InstagramStep({ engine, liveLookup, sampleHandles, initialHandle }: Props) {
  const [input, setInput] = useState(initialHandle ?? "");
  const [preview, setPreview] = useState<AccountPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offerSamples, setOfferSamples] = useState(!liveLookup);
  const [looking, startLookup] = useTransition();
  const [confirming, startConfirm] = useTransition();

  function lookup(value: string) {
    setError(null);
    setPreview(null);
    startLookup(async () => {
      const result = await lookupInstagram(value);
      if (result.ok) setPreview(result.preview);
      else {
        setError(result.error);
        if (result.sampleHandles) setOfferSamples(true);
      }
    });
  }

  function confirm() {
    if (!preview) return;
    startConfirm(async () => {
      const result = await confirmInstagram(preview.username);
      if (result && !result.ok) toast.error(result.error);
    });
  }

  function pickSample(handle: string) {
    setInput(handle);
    lookup(handle);
  }

  return (
    <div className="grid grid-cols-1 items-center gap-10 py-6 lg:min-h-[70vh] lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
      <section className="max-w-xl">
        <h1 className="text-4xl font-bold leading-tight tracking-tight text-ink sm:text-5xl">
          Which Instagram should Goonj learn?
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
          Paste your handle or profile link, or just say it. We&rsquo;ll read your public posts to understand your
          niche — no Instagram password needed.
        </p>

        <form
          className="mt-8 flex items-start gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            lookup(input);
          }}
        >
          <div className="flex-1">
            <label htmlFor="handle" className="sr-only">
              Instagram handle or profile link
            </label>
            <div
              className={cn(
                "flex h-[52px] items-center gap-2 rounded-2xl border bg-white px-4 focus-within:border-ink focus-within:ring-2 focus-within:ring-ink/10",
                error ? "border-destructive" : "border-border",
              )}
            >
              <AtSign className="size-[18px] shrink-0 text-muted-foreground" />
              <input
                id="handle"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="yourhandle or instagram.com/yourhandle"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "handle-error" : undefined}
                className="h-full min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted-foreground/70"
              />
              {looking ? (
                <Loader2 className="size-5 animate-spin text-muted-foreground" />
              ) : (
                <Button type="submit" size="sm" variant="ghost" className="text-violet" disabled={!input.trim()}>
                  Find
                </Button>
              )}
            </div>
            {error && (
              <p id="handle-error" role="alert" className="mt-2 text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
          <VoiceButton
            engine={engine}
            label="Say your handle"
            onTranscript={async (t) => {
              const result = await handleFromVoice(t.clean || t.raw);
              if (result.ok) {
                setInput(result.username);
                lookup(result.username);
              } else setError(result.error);
            }}
          />
        </form>

        <ul className="mt-6 space-y-2 text-[15px] text-ink/80">
          <li className="flex items-center gap-2">
            <Check className="size-4 text-success" /> Works with any public account
          </li>
          <li className="flex items-center gap-2">
            <Check className="size-4 text-success" /> Read-only: Goonj never posts or logs in as you
          </li>
        </ul>

        {offerSamples ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-white/60 p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-ink">
              <Sparkles className="size-4 text-violet" />
              {liveLookup ? "Just exploring? Start from a sample creator" : "Try Goonj with a sample creator"}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {sampleHandles.map((handle) => (
                <button
                  key={handle}
                  type="button"
                  onClick={() => pickSample(handle)}
                  className="rounded-full border border-border bg-white px-3 py-1.5 text-sm font-medium text-ink hover:bg-accent"
                >
                  @{handle}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <p className="mt-8 text-sm text-muted-foreground">
            Just exploring?{" "}
            <button type="button" className="font-medium text-violet hover:underline" onClick={() => setOfferSamples(true)}>
              Use a sample creator
            </button>
          </p>
        )}
      </section>

      <section aria-live="polite">
        {preview ? (
          <PreviewCard preview={preview} confirming={confirming} onConfirm={confirm} onReject={() => setPreview(null)} />
        ) : looking ? (
          <PreviewSkeleton />
        ) : (
          <div className="hidden rounded-3xl border border-dashed border-border p-10 text-center text-muted-foreground lg:block">
            Your page preview shows up here.
          </div>
        )}
      </section>
    </div>
  );
}

function PreviewCard({
  preview,
  confirming,
  onConfirm,
  onReject,
}: {
  preview: AccountPreview;
  confirming: boolean;
  onConfirm: () => void;
  onReject: () => void;
}) {
  const stats = [
    { value: formatCompact(preview.followers), label: "followers" },
    { value: formatCompact(preview.mediaCount), label: "posts" },
    { value: preview.accountType, label: "account" },
  ];
  return (
    <div className="surface mx-auto max-w-md rounded-3xl p-6 shadow-[0_20px_60px_-30px_rgba(11,11,15,0.35)]">
      <p className="flex items-center gap-2 text-sm font-medium text-success">
        <span className="size-2 rounded-full bg-success" /> Found it
        {preview.source === "sample" && (
          <span className="ml-auto rounded-md bg-orange-soft px-2 py-0.5 text-xs font-medium text-[#9a4d0b]">Sample data</span>
        )}
      </p>
      <div className="mt-4 flex items-center gap-3">
        <Avatar name={preview.fullName ?? preview.username} className="size-16 text-lg" />
        <div className="min-w-0">
          <p className="truncate text-xl font-bold text-ink">@{preview.username}</p>
          <p className="truncate text-muted-foreground">
            {[preview.fullName, preview.city].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
      {preview.biography && <p className="mt-4 text-[15px] leading-relaxed text-ink/90">{preview.biography}</p>}
      <dl className="mt-4 grid grid-cols-3 gap-2">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl bg-muted px-2 py-3 text-center">
            <dt className="sr-only">{s.label}</dt>
            <dd className="text-lg font-bold text-ink">{s.value}</dd>
            <dd className="text-xs text-muted-foreground">{s.label}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {preview.thumbnails.map((url, i) => (
          <PostTile key={i} index={i} thumbnailUrl={url} className="aspect-square" />
        ))}
      </div>
      <div className="mt-5 flex gap-2">
        <Button size="xl" className="flex-1" onClick={onConfirm} disabled={confirming}>
          {confirming && <Loader2 className="animate-spin" />}
          Yes, that&rsquo;s me
        </Button>
        <Button size="xl" variant="outline" onClick={onReject} disabled={confirming}>
          Not me
        </Button>
      </div>
    </div>
  );
}

function PreviewSkeleton() {
  return (
    <div className="surface mx-auto max-w-md animate-pulse rounded-3xl p-6" aria-label="Looking up the account">
      <div className="flex items-center gap-3">
        <div className="size-16 rounded-full bg-muted" />
        <div className="space-y-2">
          <div className="h-5 w-40 rounded bg-muted" />
          <div className="h-4 w-24 rounded bg-muted" />
        </div>
      </div>
      <div className="mt-6 h-12 rounded-xl bg-muted" />
      <div className="mt-4 grid grid-cols-3 gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="aspect-square rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}
