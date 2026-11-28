"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Check, Loader2, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { nichesFromVoice, saveNiches } from "@/actions/onboarding";
import { Button } from "@/components/ui/button";
import { VoiceButton } from "@/components/voice/voice-button";
import type { SpeechEngine } from "@/hooks/use-voice-input";
import { NICHES, NICHE_ROLE_LABELS, nicheById, type NicheRole } from "@/lib/onboarding/catalogue";
import { cleanPillar, PILLAR_MAX_CHARS, PILLARS_MAX, type NicheChoice, type Pillar } from "@/lib/onboarding/schemas";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "all", label: "All niches" },
  { id: "rising", label: "Trending in India" },
  { id: "brands", label: "Highest brand spend" },
] as const;

const DOTS = ["bg-violet", "bg-orange", "bg-sky", "bg-[#8b7cf6]", "bg-[#c0267a]", "bg-success"];
const ROLE_STYLE: Record<NicheRole, string> = {
  main: "bg-violet-soft text-violet",
  side: "bg-orange-soft text-[#b4600f]",
  try: "bg-sky-soft text-sky",
};
const NEXT_ROLE: Record<NicheRole, NicheRole> = { main: "side", side: "try", try: "main" };

type Props = {
  engine: SpeechEngine;
  initialNiches: NicheChoice[];
  suggestedIds: string[];
  initialPillars: Pillar[];
};

/** Exactly one main niche: promote the first side if the main is removed. */
function normalise(choices: NicheChoice[]): NicheChoice[] {
  if (choices.length === 0 || choices.some((c) => c.role === "main")) return choices;
  const promote = choices.findIndex((c) => c.role === "side");
  return choices.map((c, i) => (i === (promote === -1 ? 0 : promote) ? { ...c, role: "main" } : c));
}

export function NicheStep({ engine, initialNiches, suggestedIds, initialPillars }: Props) {
  const [choices, setChoices] = useState<NicheChoice[]>(initialNiches);
  const [pillars, setPillars] = useState<Pillar[]>(initialPillars);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("all");
  const [query, setQuery] = useState("");
  const [newPillar, setNewPillar] = useState("");
  const [addingPillar, setAddingPillar] = useState(false);
  const [saving, startSave] = useTransition();

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return NICHES.filter((n) => (tab === "rising" ? n.rising : tab === "brands" ? n.brands : true)).filter(
      (n) => !q || n.label.toLowerCase().includes(q) || n.sub.toLowerCase().includes(q),
    );
  }, [tab, query]);

  const selected = (id: string) => choices.some((c) => c.id === id);

  function toggle(id: string) {
    setChoices((prev) =>
      prev.some((c) => c.id === id)
        ? normalise(prev.filter((c) => c.id !== id))
        : normalise([...prev, { id, role: prev.length === 0 ? "main" : "side" }]),
    );
  }

  function cycleRole(id: string) {
    setChoices((prev) => {
      const target = prev.find((c) => c.id === id);
      if (!target) return prev;
      const role = NEXT_ROLE[target.role];
      // Making one niche main demotes the old main to side.
      return normalise(
        prev.map((c) => (c.id === id ? { ...c, role } : role === "main" && c.role === "main" ? { ...c, role: "side" } : c)),
      );
    });
  }

  /** Adds pillars (cleaned, de-duplicated, capped) and keeps existing ones first. */
  function mergePillars(labels: string[]) {
    setPillars((prev) => {
      const next = [...prev];
      for (const raw of labels) {
        const label = cleanPillar(raw);
        if (label.length < 2 || next.some((p) => p.label.toLowerCase() === label.toLowerCase())) continue;
        if (next.length >= PILLARS_MAX) break;
        next.push({ label, selected: true });
      }
      return next;
    });
  }

  function addPillar() {
    if (newPillar.trim().length < 2) return;
    mergePillars([newPillar]);
    setNewPillar("");
    setAddingPillar(false);
  }

  async function onSpoken(text: string) {
    const result = await nichesFromVoice(text);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    if (result.niches.length) setChoices(normalise(result.niches));
    if (result.pillars.length) mergePillars(result.pillars);
    toast.success(`Updated your mix from what you said`);
  }

  function save() {
    startSave(async () => {
      const result = await saveNiches({ niches: choices, pillars });
      if (result && !result.ok) toast.error(result.error);
    });
  }

  return (
    <div className="space-y-6 py-4">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <h1 className="text-4xl font-bold tracking-tight text-ink">What do you make?</h1>
          <p className="mt-2 text-lg text-muted-foreground">
            We picked these from your posts. Tap to add or remove, or just tell us — &ldquo;mostly travel, some food,
            want to start finance&rdquo;.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-2xl bg-lime px-4 py-2 font-semibold text-ink">
          Say it instead
          <VoiceButton engine={engine} onTranscript={(t) => onSpoken(t.clean || t.raw)} label="Say what you make" className="[&>button]:size-10 [&>button]:rounded-xl [&>button]:bg-ink [&>button]:text-lime" />
        </div>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_380px]">
        <section className="surface p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="tablist" className="inline-flex rounded-xl bg-muted p-1">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                    tab === t.id ? "bg-white text-ink shadow-sm" : "text-muted-foreground hover:text-ink",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-border bg-white px-3 sm:w-64">
              <Search className="size-4 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${NICHES.length} niches`}
                className="min-w-0 flex-1 bg-transparent text-sm outline-none"
              />
            </label>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {visible.map((niche) => {
              const on = selected(niche.id);
              return (
                <button
                  key={niche.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(niche.id)}
                  className={cn(
                    "flex min-h-[84px] flex-col rounded-2xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20",
                    on ? "border-ink bg-lime-soft" : "border-border bg-white hover:border-ink/30",
                  )}
                >
                  <span className="flex items-start gap-2">
                    <span aria-hidden>{niche.emoji}</span>
                    <span className="flex-1 font-semibold leading-tight text-ink">{niche.label}</span>
                    {on ? (
                      <span className="flex items-center gap-0.5 text-xs font-semibold text-[#3f5a00]">
                        <Check className="size-3.5" />
                        {suggestedIds.includes(niche.id) ? "yours" : "added"}
                      </span>
                    ) : niche.rising ? (
                      <span className="text-xs font-semibold text-[#c2410c]">↑ rising</span>
                    ) : niche.brands ? (
                      <span className="text-xs font-semibold text-violet">₹ brands</span>
                    ) : null}
                  </span>
                  <span className="mt-1.5 text-[13px] text-muted-foreground">{niche.sub}</span>
                </button>
              );
            })}
            {visible.length === 0 && <p className="col-span-full py-8 text-center text-muted-foreground">No niche matches &ldquo;{query}&rdquo;.</p>}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            List built from 2025–26 India creator-economy reports: brand-spend share, fastest-growing categories and
            non-metro / regional growth. Language is asked next, as its own setting.
          </p>
        </section>

        <aside className="flex flex-col gap-4">
          <section className="surface p-5">
            <h2 className="font-semibold text-ink">Your mix</h2>
            {choices.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">Pick at least one niche.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {choices.map((c, i) => (
                  <li key={c.id} className="flex items-center gap-3">
                    <span className={cn("size-2.5 rounded-sm", DOTS[i % DOTS.length])} aria-hidden />
                    <span className="flex-1 text-[15px] text-ink">{nicheById(c.id)?.label}</span>
                    <button
                      type="button"
                      onClick={() => cycleRole(c.id)}
                      title="Tap to change"
                      className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", ROLE_STYLE[c.role])}
                    >
                      {NICHE_ROLE_LABELS[c.role]}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="surface flex-1 p-5">
            <h2 className="font-semibold text-ink">
              Content pillars <span className="font-normal text-muted-foreground">· from your posts</span>
            </h2>
            <ul className="mt-3 space-y-2">
              {pillars.map((p, i) => (
                <li key={p.label} className="group flex items-start gap-2">
                  <label className="flex flex-1 cursor-pointer items-start gap-3 text-[15px] text-ink">
                    <input
                      type="checkbox"
                      checked={p.selected}
                      onChange={() =>
                        setPillars((prev) => prev.map((x, j) => (j === i ? { ...x, selected: !x.selected } : x)))
                      }
                      className="mt-1 size-4 accent-ink"
                    />
                    {p.label}
                  </label>
                  <button
                    type="button"
                    aria-label={`Remove ${p.label}`}
                    onClick={() => setPillars((prev) => prev.filter((_, j) => j !== i))}
                    className="mt-0.5 rounded-md p-1 text-muted-foreground opacity-60 hover:bg-accent hover:text-ink group-hover:opacity-100"
                  >
                    <X className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
            {pillars.length >= PILLARS_MAX ? (
              <p className="mt-3 text-sm text-muted-foreground">That&rsquo;s {PILLARS_MAX} pillars — remove one to add another.</p>
            ) : addingPillar ? (
              <form
                className="mt-3 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  addPillar();
                }}
              >
                <input
                  autoFocus
                  value={newPillar}
                  onChange={(e) => setNewPillar(e.target.value)}
                  placeholder="e.g. Hostel reviews"
                  maxLength={PILLAR_MAX_CHARS}
                  className="h-9 min-w-0 flex-1 rounded-lg border border-border px-3 text-sm outline-none focus:border-ink"
                />
                <Button type="submit" size="sm">
                  Add
                </Button>
              </form>
            ) : (
              <button type="button" onClick={() => setAddingPillar(true)} className="mt-3 flex items-center gap-1 text-sm font-semibold text-violet">
                <Plus className="size-4" /> Add a pillar
              </button>
            )}
          </section>

          <div className="flex gap-2">
            <Button asChild variant="outline" size="xl">
              <Link href="/onboarding/profile">Back</Link>
            </Button>
            <Button size="xl" className="flex-1" onClick={save} disabled={saving || choices.length === 0}>
              {saving && <Loader2 className="animate-spin" />}
              Continue
            </Button>
          </div>
        </aside>
      </div>
    </div>
  );
}
