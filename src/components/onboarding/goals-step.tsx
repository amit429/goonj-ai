"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowUp, Check, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { goalsFromVoice, saveGoals } from "@/actions/onboarding";
import { Button } from "@/components/ui/button";
import { VoiceButton } from "@/components/voice/voice-button";
import type { SpeechEngine } from "@/hooks/use-voice-input";
import { formatCompact } from "@/lib/format";
import { GOAL_FIELDS, GOAL_OPTIONS, type GoalKey } from "@/lib/onboarding/catalogue";
import type { Goals, SimilarCreator } from "@/lib/onboarding/schemas";
import { cn } from "@/lib/utils";
import { Chip } from "./chip";
import { PostTile } from "./post-tile";

type Props = {
  engine: SpeechEngine;
  initialGoals: Goals;
  similar: SimilarCreator[];
  initialWatch: string[];
};

/** Voice answers add to multi-choice fields and replace single-choice ones. */
function mergeGoals(current: Goals, spoken: Partial<Goals>): Goals {
  const next = { ...current };
  for (const field of GOAL_FIELDS) {
    const value = spoken[field.key];
    if (value == null || (Array.isArray(value) && value.length === 0)) continue;
    if (field.multi) {
      const merged = [...new Set([...(current[field.key] as string[]), ...(value as string[])])];
      (next as Record<GoalKey, unknown>)[field.key] = merged;
    } else {
      (next as Record<GoalKey, unknown>)[field.key] = value;
    }
  }
  return next;
}

export function GoalsStep({ engine, initialGoals, similar, initialWatch }: Props) {
  const [goals, setGoals] = useState<Goals>(initialGoals);
  const [watch, setWatch] = useState<string[]>(initialWatch);
  const [spoken, setSpoken] = useState<{ cleaned: string; filled: number } | null>(null);
  const [interpreting, startInterpret] = useTransition();
  const [saving, startSave] = useTransition();

  function toggle(key: GoalKey, option: string, multi: boolean) {
    setGoals((prev) => {
      const current = prev[key];
      if (multi) {
        const list = current as string[];
        return { ...prev, [key]: list.includes(option) ? list.filter((o) => o !== option) : [...list, option] };
      }
      return { ...prev, [key]: current === option ? null : option };
    });
  }

  function onSpoken(text: string) {
    startInterpret(async () => {
      const result = await goalsFromVoice(text);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setGoals((prev) => mergeGoals(prev, result.goals));
      setSpoken({ cleaned: result.cleaned, filled: result.filled });
    });
  }

  function save() {
    startSave(async () => {
      const result = await saveGoals({ goals, watch });
      if (result && !result.ok) toast.error(result.error);
    });
  }

  return (
    <div className="space-y-6 py-4">
      <header>
        <h1 className="text-4xl font-bold tracking-tight text-ink">A few things about you</h1>
        <p className="mt-2 text-lg text-muted-foreground">
          Answer by tapping or by talking. Everything here can be changed later in Settings.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_400px]">
        <div className="grid grid-cols-1 content-start gap-4 sm:grid-cols-2">
          {GOAL_FIELDS.map((field) => {
            const value = goals[field.key];
            return (
              <fieldset key={field.key} className="surface p-5">
                <legend className="sr-only">{field.title}</legend>
                <p aria-hidden className="font-semibold text-ink">
                  {field.title}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {GOAL_OPTIONS[field.key].map((option) => (
                    <Chip
                      key={option}
                      selected={field.multi ? (value as string[]).includes(option) : value === option}
                      onClick={() => toggle(field.key, option, field.multi)}
                    >
                      {option}
                    </Chip>
                  ))}
                </div>
              </fieldset>
            );
          })}
        </div>

        <aside className="flex flex-col gap-4">
          <section className="rounded-3xl bg-ink p-5 text-white" aria-live="polite">
            {spoken ? (
              <>
                <p className="flex items-center gap-2 text-sm text-white/60">
                  <span className="size-2 rounded-full bg-lime" /> You said · cleaned up
                </p>
                <p className="mt-2 text-lg leading-snug">&ldquo;{spoken.cleaned}&rdquo;</p>
                <p className="mt-3 flex items-center gap-1 text-sm text-white/60">
                  Filled {spoken.filled} answer{spoken.filled === 1 ? "" : "s"} from this <ArrowUp className="size-3.5" />
                </p>
              </>
            ) : (
              <>
                <p className="text-sm text-white/60">Faster: say it all at once</p>
                <p className="mt-2 text-lg leading-snug">
                  &ldquo;I want to hit 100K by June, post 4 reels a week, and start doing paid collabs with travel and
                  fintech brands. Mostly Hinglish.&rdquo;
                </p>
              </>
            )}
            <div className="mt-4 flex items-center gap-3">
              <VoiceButton engine={engine} onTranscript={(t) => onSpoken(t.clean || t.raw)} label="Say your goals" pillPlacement="bottom" />
              <span className="text-sm text-white/70">
                {interpreting ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="size-4 animate-spin" /> Filling in your answers…
                  </span>
                ) : spoken ? (
                  "Say more to add to it"
                ) : (
                  "Tap and talk"
                )}
              </span>
            </div>
          </section>

          <section className="surface flex-1 p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="font-semibold text-ink">Creators to keep an eye on</h2>
              <span className="text-sm text-muted-foreground">suggested</span>
            </div>
            {similar.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                No suggestions yet. You can add competitors any time by saying &ldquo;@handle ko track karo&rdquo;.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {similar.map((creator, i) => {
                  const on = watch.includes(creator.username);
                  return (
                    <li key={creator.username} className="flex items-center gap-3">
                      <PostTile index={i} className="size-10 shrink-0 rounded-full" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-ink">@{creator.username}</p>
                        <p className="truncate text-sm text-muted-foreground">
                          {[creator.label, creator.followers != null ? formatCompact(creator.followers) : null]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-pressed={on}
                        aria-label={`${on ? "Stop watching" : "Watch"} @${creator.username}`}
                        onClick={() => setWatch((prev) => (on ? prev.filter((u) => u !== creator.username) : [...prev, creator.username]))}
                        className={cn(
                          "grid size-9 place-items-center rounded-lg border transition-colors",
                          on ? "border-lime bg-lime-soft text-ink" : "border-border bg-white text-ink hover:bg-accent",
                        )}
                      >
                        {on ? <Check className="size-4" /> : <Plus className="size-4" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <div className="flex gap-2">
            <Button asChild variant="outline" size="xl">
              <Link href="/onboarding/niche">Back</Link>
            </Button>
            <Button size="xl" className="flex-1" onClick={save} disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}
              Continue
            </Button>
          </div>
        </aside>
      </div>
    </div>
  );
}
