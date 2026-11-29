"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, BookmarkCheck, CalendarClock, Check, Circle, Loader2, Minus, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import { briefToIdeas, confirmResearch, deleteBrief, rerunBriefNow, retryResearchStage, runBriefCommand, runResearchStageAction, setBriefSchedule, startResearch, toggleBriefSaved } from "@/actions/research";
import { SectionView } from "@/components/research/sections";
import { Segs, withHighlight } from "@/components/research/segs";
import { useRegisterVoiceTarget } from "@/components/voice/voice-target";
import { type BriefData, type ResearchStage, type StageState, SCAN_REQUESTS } from "@/lib/research/types";
import { cn } from "@/lib/utils";

const RANK: Record<StageState, number> = { pending: 0, running: 1, done: 2, skipped: 2, failed: 2 };
const IST = (iso: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(new Date(iso));

/** A slower response must never overwrite a faster one: take whichever is further along. */
function merge(prev: BriefData, next: BriefData): BriefData {
  const stages = { ...prev.stages };
  for (const [k, v] of Object.entries(next.stages) as [ResearchStage, NonNullable<BriefData["stages"][ResearchStage]>][]) {
    const cur = stages[k];
    if (!cur || RANK[v.state] >= RANK[cur.state]) stages[k] = v;
  }
  return { ...next, stages, web: next.web ?? prev.web, sections: next.sections ?? prev.sections, answer: next.answer ?? prev.answer, plan: next.plan ?? prev.plan };
}

const STEP_LABEL: Record<ResearchStage, (b: BriefData) => string> = {
  plan: () => "Understanding your question",
  web: () => "Searching the web",
  niche: (b) => `Reading Instagram${b.plan?.niche ? `: ${b.plan.niche.label}` : ""}`,
  mine: () => "Comparing with your page",
  answer: () => "Writing the brief",
};

function Progress({ brief }: { brief: BriefData }) {
  const steps = (["plan", "web", "niche", "mine", "answer"] as const).filter((s) => !(brief.stages[s]?.state === "skipped" && s !== "plan" && s !== "answer"));
  const done = steps.filter((s) => ["done", "skipped", "failed"].includes(brief.stages[s]?.state ?? "")).length;
  return (
    <section className="surface p-6" aria-live="polite" aria-label="Research progress">
      <div className="flex items-center justify-between"><h2 className="font-semibold text-ink">Researching…</h2><span className="text-sm tabular-nums text-muted-foreground">{done} of {steps.length}</span></div>
      <div className="mt-3 h-2 rounded-full bg-muted" aria-hidden><div className="h-full rounded-full bg-lime transition-all duration-500" style={{ width: `${Math.max(6, (done / steps.length) * 100)}%` }} /></div>
      <ul className="mt-5 space-y-3">
        {steps.map((s) => {
          const st = brief.stages[s]?.state ?? "pending";
          return (
            <li key={s} className="flex items-start gap-3 text-sm">
              <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full", st === "done" ? "bg-lime text-ink" : st === "running" ? "bg-violet-soft text-violet" : st === "failed" ? "bg-destructive-soft text-destructive" : "bg-muted text-muted-foreground")}>
                {st === "done" ? <Check className="size-3" strokeWidth={3} /> : st === "running" ? <Loader2 className="size-3 animate-spin" /> : st === "skipped" ? <Minus className="size-3" /> : st === "failed" ? <X className="size-3" /> : <Circle className="size-2" />}
              </span>
              <span><span className={cn("font-medium", st === "pending" ? "text-muted-foreground" : "text-ink")}>{STEP_LABEL[s](brief)}</span>{brief.stages[s]?.note && st !== "done" && <span className="block text-xs text-muted-foreground">{brief.stages[s]!.note}</span>}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function BriefView({ initial, diagnostics = false }: { initial: BriefData; diagnostics?: boolean }) {
  const router = useRouter();
  const [brief, setBrief] = useState(initial);
  const [note, setNote] = useState<{ text: string; bad?: boolean; links?: { href: string; label: string }[] } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const started = useRef(false);
  const unfinished = initial.status === "planning" || initial.status === "running";

  const step = async (s: ResearchStage) => {
    // A step another tab (or a reload) is already running is waited for, not started twice.
    for (let tries = 0; tries < 70; tries++) {
      let r: Awaited<ReturnType<typeof runResearchStageAction>> | null = null;
      try {
        r = await runResearchStageAction(initial.id, s);
      } catch {
        setBrief((prev) => ({ ...prev, stages: { ...prev.stages, [s]: { state: "failed", note: "The connection dropped while doing this. Try again.", at: Date.now() } } }));
        return null;
      }
      if (!r.ok) { setNote({ text: r.error, bad: true }); return null; }
      setBrief((prev) => merge(prev, r.brief));
      if (r.brief.stages[s]?.state === "running") { await new Promise((res) => setTimeout(res, 3000)); continue; }
      return r.brief;
    }
    return null;
  };
  /** Everything after planning. The answer is always attempted, whatever failed on the way. */
  const runRest = async () => {
    try {
      await step("web");
      await step("niche");
      await step("mine");
    } finally {
      await step("answer");
      // The list on the left was loaded while this was still running; refresh it.
      router.refresh();
    }
  };

  useEffect(() => {
    if (started.current || !unfinished) return;
    started.current = true;
    void (async () => {
      if (initial.status === "planning" || !initial.plan) {
        const planned = await step("plan");
        if (!planned || planned.status === "failed" || planned.status === "awaiting") return;
      }
      await runRest();
    })();
    // The runner starts once for this brief.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const withBusy = async <T,>(label: string, fn: () => Promise<T>) => { setBusy(label); try { return await fn(); } finally { setBusy(null); } };
  const go = (mode: "full" | "webOnly") => withBusy(`go-${mode}`, async () => {
    const r = await confirmResearch(brief.id, mode);
    if (!r.ok) return setNote({ text: r.error, bad: true });
    setBrief((prev) => merge(prev, r.brief));
    await runRest();
  });
  const ideas = () => withBusy("ideas", async () => {
    const r = await briefToIdeas(brief.id);
    if (!r.ok) return setNote({ text: r.error, bad: true });
    setNote({ text: `Saved ${r.ideas.length} idea${r.ideas.length === 1 ? "" : "s"} to your board: ${r.ideas.map((i) => `“${i.title}”`).join(", ")}`, links: [{ href: "/ideas", label: "Open the board" }] });
    setBrief((prev) => ({ ...prev, linked: [...prev.linked, ...r.ideas.filter((i) => !prev.linked.some((l) => l.id === i.id)).map((i) => ({ kind: "idea" as const, id: i.id, label: i.title, href: `/ideas/${i.id}` }))] }));
  });
  const save = async () => {
    const r = await toggleBriefSaved(brief.id);
    if (r.ok) { setBrief((p) => ({ ...p, saved: r.saved })); toast.success(r.saved ? "Saved to your library" : "Removed from saved"); } else toast.error(r.error);
  };
  const schedule = async () => {
    const r = await setBriefSchedule(brief.id, brief.schedule !== "monthly");
    if (r.ok) { setBrief((p) => ({ ...p, schedule: r.schedule, nextRunAt: r.nextRunAt })); toast.success(r.schedule ? "I'll refresh the web part every month" : "Monthly re-run turned off"); } else toast.error(r.error);
  };
  const rerun = () => withBusy("rerun", async () => {
    const r = await rerunBriefNow(brief.id);
    if (r.ok) { setBrief((p) => ({ ...p, ...r.brief })); setNote({ text: "Refreshed the web part with today's sources. Instagram numbers are unchanged." }); } else setNote({ text: r.error, bad: true });
  });
  const retry = (stage: "web" | "niche") => withBusy(`retry-${stage}`, async () => {
    const r = await retryResearchStage(brief.id, stage);
    if (r.ok) setBrief((p) => ({ ...p, ...r.brief })); else setNote({ text: r.error, bad: true });
  });
  const remove = async () => { await deleteBrief(brief.id); router.push("/research"); };
  const askNext = async (q: string) => {
    const r = await startResearch(q, brief.id);
    if (r.ok) router.push(`/research/${r.id}`); else toast.error(r.error);
  };

  const chips = useMemo(() => ["Hostel brands jo creators ke saath kaam karte hain", "Instagram ne December mein kya badla?", "Isse mere liye 3 ideas bana do"], []);
  useRegisterVoiceTarget({
    placeholder: "Research anything",
    typePlaceholder: "e.g. top 10 food creators in Pune, or brands 50K wale creators ko kitna dete hain?",
    suggestions: chips,
    busy: busy === "voice",
    busyText: "Working on it…",
    onSubmit: async (text) => {
      setBusy("voice");
      const r = await runBriefCommand(brief.id, text);
      setBusy(null);
      if (!r.ok) return setNote({ text: r.error, bad: true });
      if (r.saved !== undefined) setBrief((p) => ({ ...p, saved: r.saved! }));
      if (r.brief) setBrief((p) => merge(p, r.brief!));
      if (r.open) return router.push(r.open);
      if (r.message) setNote({ text: r.message, links: r.ideas ? [{ href: "/ideas", label: "Open the board" }] : undefined });
    },
  });

  const a = brief.answer;
  const plan = brief.plan;
  const failedWeb = brief.stages.web?.state === "failed";
  const failedNiche = brief.stages.niche?.state === "failed";

  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-[1fr_280px]">
      <div className="min-w-0 space-y-4">
        {note && (
          <p role="status" aria-live="polite" className={cn("flex flex-wrap items-start gap-x-3 gap-y-1 rounded-xl px-4 py-3 text-sm", note.bad ? "bg-destructive-soft text-destructive" : "bg-ink text-white")}>
            <span className="min-w-0 flex-1">{note.text}</span>
            {note.links?.map((l) => <Link key={l.href} href={l.href} className="font-semibold text-lime underline underline-offset-2">{l.label}</Link>)}
            <button aria-label="Dismiss" onClick={() => setNote(null)}><X className="size-4 opacity-70" /></button>
          </p>
        )}

        {brief.status === "failed" ? (
          <section role="alert" className="surface p-6 text-center"><h2 className="text-lg font-bold text-ink">Couldn’t start this research</h2><p className="mx-auto mt-1 max-w-lg text-muted-foreground">{brief.error ?? "Something went wrong."}</p><Link href="/research" className="mt-4 inline-block rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white">Ask something else</Link></section>
        ) : brief.status === "awaiting" && plan ? (
          <section className="surface p-6" aria-label="Research plan">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Here’s my plan</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">{plan.title}</h1>
            {plan.clarify ? (
              <p className="mt-4 rounded-xl bg-orange-soft px-4 py-3 text-ink">One thing first: {plan.clarify} <span className="text-muted-foreground">Say or type your answer and I’ll carry on.</span></p>
            ) : (
              <>
                <ul className="mt-4 space-y-3 text-sm">
                  {plan.web && <li className="flex gap-3"><span className="mt-0.5 rounded-md bg-sky-soft px-2 py-0.5 text-xs font-bold text-sky">Web</span><span className="text-ink">Search the web: “{plan.web.query}” <span className="text-muted-foreground">· free</span></span></li>}
                  {plan.niche && <li className="flex gap-3"><span className="mt-0.5 rounded-md bg-violet-soft px-2 py-0.5 text-xs font-bold text-violet">Instagram</span><span className="text-ink">Scan {plan.niche.label}: the creators found, and their last 12 reels each <span className="text-muted-foreground">· about {SCAN_REQUESTS} HikerAPI requests (kept for 24 hours, so asking again is free)</span></span></li>}
                  {plan.compareWithMine && <li className="flex gap-3"><span className="mt-0.5 rounded-md bg-lime-soft px-2 py-0.5 text-xs font-bold text-[#3f5a00]">Your page</span><span className="text-ink">Compare with your own reels <span className="text-muted-foreground">· free</span></span></li>}
                </ul>
                <div className="mt-5 flex flex-wrap gap-2">
                  <button onClick={() => void go("full")} disabled={!!busy} className="inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{busy === "go-full" && <Loader2 className="size-4 animate-spin" />}Run the research ({SCAN_REQUESTS} requests)</button>
                  {plan.web && <button onClick={() => void go("webOnly")} disabled={!!busy} className="rounded-xl border border-border px-5 py-2.5 text-sm font-semibold hover:bg-accent disabled:opacity-60">Web only (free)</button>}
                  <button onClick={() => void remove()} className="rounded-xl px-4 py-2.5 text-sm text-muted-foreground hover:text-ink">Cancel</button>
                </div>
              </>
            )}
          </section>
        ) : brief.status !== "ready" || !a ? (
          <>{plan && <h1 className="text-2xl font-bold tracking-tight text-ink">{plan.title}</h1>}<Progress brief={brief} /></>
        ) : (
          <>
            <header>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-sky-soft px-2.5 py-1 font-semibold text-sky">Research brief</span>
                {brief.web && <span className="text-muted-foreground">{brief.sample ? "India" : `India · searched ${IST(brief.web.searchedAt)}`}{brief.web.sources.length ? ` · ${brief.web.sources.length} sources` : ""}</span>}
                {brief.sections && brief.sections.length > 0 && <span className="rounded-full bg-violet-soft px-2.5 py-1 font-semibold text-violet">Instagram data{brief.igSource === "sample" ? " (sample accounts)" : ""}</span>}
                {brief.sample && <span className="rounded-full bg-orange-soft px-2.5 py-1 font-semibold text-[#b4600f]">Sample brief: illustrative, not real research</span>}
              </div>
              <h1 className="mt-2 text-[28px] font-bold leading-tight tracking-tight text-ink">{brief.title}</h1>
            </header>

            <section className="rounded-2xl border border-lime bg-lime-soft p-5" aria-label="Short answer">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Short answer</p>
              <p className="mt-2 text-[18px] leading-relaxed text-ink"><Segs segs={withHighlight(a.short, a.highlight)} /></p>
            </section>

            {a.points.length > 0 && (
              <section aria-label="Key points"><h2 className="mb-2 font-semibold text-ink">Key points</h2>
                <ul className="space-y-2 text-[15px] leading-relaxed text-ink">{a.points.map((p, i) => <li key={i} className="flex gap-2.5"><span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-violet" /><span><Segs segs={p} /></span></li>)}</ul>
              </section>
            )}

            {a.table && (
              <div className="overflow-x-auto rounded-xl border border-border bg-muted/50">
                <table className="w-full min-w-[480px] text-left text-sm"><thead className="text-xs font-semibold text-muted-foreground"><tr>{a.table.headers.filter((h, i, all) => !(i === all.length - 1 && h.toLowerCase() === "source")).map((h, i) => <th key={i} className="px-4 py-2.5">{h}</th>)}<th className="px-4 py-2.5">Source</th></tr></thead>
                  <tbody>{a.table.rows.map((r, i) => <tr key={i} className="border-t border-border">{r.cells.slice(0, a.table!.headers.at(-1)?.toLowerCase() === "source" ? a.table!.headers.length - 1 : a.table!.headers.length).map((c, j) => <td key={j} className="px-4 py-2.5 text-ink">{c}</td>)}<td className="px-4 py-2.5 text-violet">{r.sources.length ? r.sources.map((n) => <a key={n} href={`#source-${n}`} className="mr-1.5 hover:underline">{n}</a>) : <span className="text-muted-foreground">—</span>}</td></tr>)}</tbody></table>
              </div>
            )}

            {(failedWeb || failedNiche) && (
              <section role="alert" className="rounded-xl border border-[#f3c9a3] bg-orange-soft px-4 py-3 text-sm" aria-label="Parts that couldn't be read">
                <p className="font-semibold text-ink">Part of this brief couldn’t be finished</p>
                <ul className="mt-2 space-y-2">
                  {(["web", "niche"] as const).filter((s) => brief.stages[s]?.state === "failed").map((s) => (
                    <li key={s} className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="min-w-0 flex-1"><span className="font-medium text-ink">{s === "web" ? "Web search" : "Instagram"}:</span> <span className="text-[#7c4a14]">{brief.stages[s]?.note}</span>{brief.stages[s]?.detail && <span className="block text-xs text-muted-foreground">{brief.stages[s]?.detail}</span>}</span>
                      <button onClick={() => void retry(s)} disabled={busy === `retry-${s}`} className="rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">{busy === `retry-${s}` ? "Trying…" : "Try again"}</button>
                      {diagnostics && <Link href={`/diagnostics?report=${brief.id}`} className="text-xs font-semibold text-violet hover:underline">See the call</Link>}</li>
                  ))}
                </ul>
              </section>
            )}
            {Object.values(brief.stages).some((s) => s?.state === "skipped" && s.note && /sample data|no public creators|Connect your own/.test(s.note)) && (
              <p className="rounded-xl bg-muted/70 px-4 py-3 text-sm text-muted-foreground">{Object.values(brief.stages).find((s) => s?.state === "skipped" && s.note && /sample data|no public creators|Connect your own/.test(s.note))?.note}</p>
            )}

            {brief.sections?.map((s) => <SectionView key={s.kind} section={s} />)}

            {brief.web && brief.web.sources.length > 0 && (
              <section aria-label="Sources"><h2 className="mb-2 font-semibold text-ink">Sources</h2>
                <ol className="space-y-1.5 text-sm">
                  {brief.web.sources.map((s) => (
                    <li key={s.n} id={`source-${s.n}`} className="scroll-mt-24">{s.n}.{" "}
                      {s.url ? <a href={s.url} target="_blank" rel="noreferrer" className="text-violet hover:underline">{s.title}</a> : <span className="text-ink">{s.title}</span>}
                      <span className="text-muted-foreground"> · {s.url ? s.host : "sample, not a real source"}</span></li>
                  ))}
                </ol>
                {brief.web.queries.length > 0 && <p className="mt-3 text-xs text-muted-foreground">Searched for: {brief.web.queries.map((q) => `“${q}”`).join(", ")}</p>}
              </section>
            )}

            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
              <button onClick={() => void ideas()} disabled={busy === "ideas"} className="inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{busy === "ideas" ? <><Loader2 className="size-4 animate-spin" />Making ideas…</> : "Turn into ideas for me"}</button>
              <button onClick={() => void save()} aria-pressed={brief.saved} className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-accent">{brief.saved ? <><BookmarkCheck className="size-4 text-violet" />Saved to Library</> : <><Bookmark className="size-4" />Save to Library</>}</button>
              {plan?.web && <button onClick={() => void schedule()} aria-pressed={brief.schedule === "monthly"} className={cn("inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium", brief.schedule ? "border-violet bg-violet-soft text-violet" : "border-border hover:bg-accent")}><CalendarClock className="size-4" />{brief.schedule ? `Re-runs monthly${brief.nextRunAt ? ` · next ${IST(brief.nextRunAt)}` : ""}` : "Re-run monthly"}</button>}
              {plan?.web && <button onClick={() => void rerun()} disabled={busy === "rerun"} className="inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-muted-foreground hover:text-ink disabled:opacity-60"><RefreshCw className={cn("size-4", busy === "rerun" && "animate-spin")} />Re-run now</button>}
              <button onClick={() => void remove()} className="ml-auto text-sm text-muted-foreground hover:text-destructive">Delete</button>
            </div>
          </>
        )}
      </div>

      <aside className="space-y-4 xl:sticky xl:top-4 xl:h-fit">
        <section className="surface p-4"><h2 className="mb-3 font-semibold text-ink">Linked to</h2>
          {brief.linked.length === 0 ? <p className="text-sm text-muted-foreground">Nothing yet. Turn this into ideas and they will be linked here.</p> : <ul className="space-y-2">{brief.linked.map((l) => <li key={l.id}><Link href={l.href} className="block rounded-lg bg-orange-soft px-3 py-2 text-sm font-medium text-[#7c4a14] hover:opacity-80">{l.label} <span className="text-xs opacity-70">· idea</span></Link></li>)}</ul>}
        </section>
        {a && a.askNext.length > 0 && (
          <section className="surface p-4"><h2 className="mb-3 font-semibold text-ink">Ask next</h2>
            <ul className="space-y-2">{a.askNext.map((q) => <li key={q}><button onClick={() => void askNext(q)} className="w-full rounded-lg border border-border px-3 py-2 text-left text-sm text-ink hover:border-ink">{q}</button></li>)}</ul>
          </section>
        )}
      </aside>
    </div>
  );
}
