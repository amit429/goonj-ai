"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, BookmarkCheck, Check, ChevronLeft, Circle, Loader2, Minus, X } from "lucide-react";
import { toast } from "sonner";
import { hookInMyStyle, measureNextHook, refreshCompare, reportToIdeas, readMoreComments, retryReportStage, runReportCommand, runReportStage, scriptFromReport, setReportPoints, startReport, toggleSaved, trackOwner } from "@/actions/linklab";
import { LinkBar } from "@/components/linklab/link-bar";
import { CommentsTab } from "@/components/linklab/tabs/comments";
import { CompareTab, type Me } from "@/components/linklab/tabs/compare";
import { HookTab } from "@/components/linklab/tabs/hook";
import { MetricsTab } from "@/components/linklab/tabs/metrics";
import { IST_DATE } from "@/components/linklab/tabs/shared";
import { SummaryTab } from "@/components/linklab/tabs/summary";
import { useRegisterVoiceTarget } from "@/components/voice/voice-target";
import { formatCompact } from "@/lib/format";
import { isPausedCode } from "@/lib/instagram/types";
import { reelMetrics } from "@/lib/linklab/metrics";
import { type PointId } from "@/lib/linklab/points";
import { parseInstagramLink } from "@/lib/linklab/url";
import { REPORT_TABS, type ReportData, type ReportTab, type Stage, type StageState, TAB_LABELS } from "@/lib/linklab/types";
import { cn } from "@/lib/utils";

const GRADIENTS = ["from-[#f2994a] via-[#6e56cf] to-[#0b0b0f]", "from-[#0891b2] via-[#6e56cf] to-[#0b0b0f]", "from-[#cff26a] via-[#0891b2] to-[#0b0b0f]", "from-[#f2994a] via-[#c2410c] to-[#0b0b0f]"];
const gradientFor = (code: string) => GRADIENTS[[...code].reduce((a, c) => a + c.charCodeAt(0), 0) % GRADIENTS.length];
const RANK: Record<StageState, number> = { pending: 0, running: 1, done: 2, skipped: 2, failed: 2 };

/** A slower response must never overwrite a faster one: take whichever is further along. */
function merge(prev: ReportData, next: ReportData): ReportData {
  const stages = { ...prev.stages };
  for (const [k, v] of Object.entries(next.stages) as [Stage, NonNullable<ReportData["stages"][Stage]>][]) {
    const cur = stages[k];
    if (!cur || RANK[v.state] >= RANK[cur.state]) stages[k] = v;
  }
  const pick = <T,>(a: T | null, b: T | null) => (b ?? a);
  return {
    ...next,
    stages,
    media: pick(prev.media, next.media), owner: pick(prev.owner, next.owner), usual: pick(prev.usual, next.usual), comments: pick(prev.comments, next.comments),
    video: pick(prev.video, next.video), compare: next.compare ?? prev.compare, summary: next.summary ?? prev.summary,
    status: next.status === "ready" || prev.status === "ready" ? "ready" : next.status === "failed" ? "failed" : prev.status,
  };
}

const STEP_LABELS: Record<Stage, (r: ReportData) => string> = {
  media: (r) => (r.kind === "profile" ? "Reading the profile" : "Reading the link"),
  owner: (r) => `Reading ${r.owner ? `@${r.owner.username}'s` : "their"} recent reels`,
  comments: () => "Reading the comments",
  video: () => "Watching the video",
  compare: () => "Comparing with your reels",
  summary: () => "Writing the short answer",
};

/** Instagram's picture, hidden again if it won't load (its links expire). */
function Thumb({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" onError={(e) => { e.currentTarget.style.display = "none"; }} />;
}

function Progress({ report, diagnostics }: { report: ReportData; diagnostics: boolean }) {
  const order: Stage[] = ["media", "owner", "comments", "video", "compare", "summary"];
  const done = order.filter((s) => ["done", "skipped", "failed"].includes(report.stages[s]?.state ?? "")).length;
  return (
    <section className="surface p-6" aria-live="polite" aria-label="Analysis progress">
      <div className="flex items-center justify-between"><h2 className="font-semibold text-ink">Reading this link…</h2><span className="text-sm tabular-nums text-muted-foreground">{done} of {order.length}</span></div>
      <div className="mt-3 h-2 rounded-full bg-muted" aria-hidden><div className="h-full rounded-full bg-lime transition-all duration-500" style={{ width: `${Math.max(6, (done / order.length) * 100)}%` }} /></div>
      <ul className="mt-5 space-y-3">
        {order.map((s) => {
          const st = report.stages[s]?.state ?? "pending";
          return (
            <li key={s} className="flex items-start gap-3 text-sm">
              <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full", st === "done" ? "bg-lime text-ink" : st === "running" ? "bg-violet-soft text-violet" : st === "failed" ? "bg-destructive-soft text-destructive" : "bg-muted text-muted-foreground")}>
                {st === "done" ? <Check className="size-3" strokeWidth={3} /> : st === "running" ? <Loader2 className="size-3 animate-spin" /> : st === "skipped" ? <Minus className="size-3" /> : st === "failed" ? <X className="size-3" /> : <Circle className="size-2" />}
              </span>
              <span><span className={cn("font-medium", st === "pending" ? "text-muted-foreground" : "text-ink")}>{STEP_LABELS[s](report)}</span>{report.stages[s]?.note && st !== "done" && <span className="block text-xs text-muted-foreground">{report.stages[s]!.note}</span>}{st === "failed" && diagnostics && <Link href={`/diagnostics?report=${report.id}`} className="text-xs font-semibold text-violet hover:underline">See the call</Link>}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

type Example = { url: string; owner: string; title: string; views: number };

export function ReportView({ initial, tab, me, diagnostics = false, examples = [] }: { initial: ReportData; tab: ReportTab; me: Me | null; diagnostics?: boolean; examples?: Example[] }) {
  const router = useRouter();
  const [report, setReport] = useState(initial);
  const [url, setUrl] = useState(initial.url);
  const [points, setPoints] = useState<PointId[]>(initial.points);
  const [questions, setQuestions] = useState<string[]>(initial.questions);
  const [barBusy, setBarBusy] = useState(false);
  const [barError, setBarError] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; bad?: boolean; links?: { href: string; label: string }[] } | null>(null);
  const [styleHooks, setStyleHooks] = useState<{ text: string; why: string }[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [measure, setMeasure] = useState<{ busy: boolean; text: string | null }>({ busy: false, text: null });
  const started = useRef(false);
  const m = report.media;
  const ready = report.status === "ready";

  // Reading the link: media first, then the parts that don't depend on each other, then the comparison and the answer.
  // No single failure may stop the run: every step is guarded, and the answer is always attempted.
  useEffect(() => {
    if (started.current || initial.status !== "running") return;
    started.current = true;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const step = async (s: Stage) => {
      // Show the step as running the moment it starts. Waiting for a server reply to say so leaves it looking
      // idle while it works, because the replies of the steps running beside it arrive first.
      setReport((prev) => {
        const cur = prev.stages[s];
        return !cur || cur.state === "pending" ? { ...prev, stages: { ...prev.stages, [s]: { state: "running", at: Date.now() } } } : prev;
      });
      // A step another tab (or a reload) is already running is waited for, not started twice.
      for (let tries = 0; tries < 70; tries++) {
        let r: Awaited<ReturnType<typeof runReportStage>> | null = null;
        try {
          r = await runReportStage(initial.id, s);
        } catch {
          // The connection or the server dropped mid-step: say so on that step and carry on with the rest.
          setReport((prev) => ({ ...prev, stages: { ...prev.stages, [s]: { state: "failed", note: "The connection dropped while reading this. Try again.", at: Date.now() } } }));
          return null;
        }
        if (!r.ok) { setNote({ text: r.error, bad: true }); return null; }
        setReport((prev) => merge(prev, r.report));
        if (r.report.stages[s]?.state === "running") { await sleep(3000); continue; }
        return r.report;
      }
      return null;
    };
    void (async () => {
      try {
        const first = await step("media");
        if (!first || first.status === "failed") return;
        await Promise.all([step("owner"), step("comments"), step("video")]);
        await step("compare");
      } finally {
        await step("summary");
      }
    })();
  }, [initial.id, initial.status]);

  const link = parseInstagramLink(url);
  const sameLink = link.ok && link.canonical === report.url;
  const changed = points.join() !== report.points.join() || questions.join() !== report.questions.join();
  const analyseSample = async (target: string) => {
    setBarBusy(true);
    const r = await startReport(target, [], []);
    if (!r.ok) { setBarBusy(false); return toast.error(r.error); }
    router.push(`/link-lab/${r.id}`);
  };
  const analyse = async () => {
    setBarBusy(true);
    setBarError(null);
    if (sameLink) {
      const r = await setReportPoints(report.id, points, questions);
      setBarBusy(false);
      if (!r.ok) return setBarError(r.error);
      setReport((prev) => ({ ...prev, ...r.report }));
      return;
    }
    const r = await startReport(url, points, questions);
    if (!r.ok) { setBarBusy(false); return setBarError(r.error); }
    router.push(`/link-lab/${r.id}`);
  };

  const withBusy = async <T,>(label: string, fn: () => Promise<T>) => { setBusy(label); try { return await fn(); } finally { setBusy(null); } };
  const retry = (stage: "owner" | "comments" | "video") => withBusy(`retry-${stage}`, async () => {
    const r = await retryReportStage(report.id, stage);
    if (r.ok) setReport((prev) => ({ ...prev, ...r.report })); else setNote({ text: r.error, bad: true });
  });
  const moreComments = (limit: number) => withBusy("more", async () => {
    const r = await readMoreComments(report.id, limit);
    if (r.ok) { setReport((prev) => ({ ...prev, ...r.report })); setNote({ text: `Read ${r.report.comments?.read ?? limit} comments.` }); } else setNote({ text: r.error, bad: true });
  });
  const makeIdeas = () => withBusy("ideas", async () => {
    const r = await reportToIdeas(report.id);
    setNote(r.ok ? { text: `Saved ${r.ideas.length} idea${r.ideas.length === 1 ? "" : "s"} to your board: ${r.ideas.map((i) => `“${i.title}”`).join(", ")}`, links: [{ href: "/ideas", label: "Open the board" }] } : { text: r.error, bad: true });
  });
  const makeScript = () => withBusy("script", async () => {
    const r = await scriptFromReport(report.id);
    if (r.ok) router.push(`/ideas/${r.ideaId}`); else setNote({ text: r.error, bad: true });
  });
  const makeStyle = () => withBusy("style", async () => {
    const r = await hookInMyStyle(report.id);
    if (r.ok) { setStyleHooks(r.hooks); router.replace(`/link-lab/${report.id}?tab=hook`, { scroll: false }); } else setNote({ text: r.error, bad: true });
  });
  const track = () => withBusy("track", async () => {
    const r = await trackOwner(report.id);
    setNote(r.ok ? { text: r.already ? `@${r.username} is already in your competitors.` : `Now tracking @${r.username}.` } : { text: r.error, bad: true });
  });
  const save = async () => {
    const r = await toggleSaved(report.id);
    if (r.ok) { setReport((p) => ({ ...p, saved: r.saved })); toast.success(r.saved ? "Report saved" : "Removed from saved"); } else toast.error(r.error);
  };
  const measureHooks = async () => {
    setMeasure({ busy: true, text: "Reading your reels…" });
    for (let i = 0; i < 6; i++) {
      const r = await measureNextHook();
      if (!r.ok) return setMeasure({ busy: false, text: r.error });
      setMeasure({ busy: true, text: `Read ${r.measured} of ${r.wanted}${r.title ? `: “${r.title.slice(0, 40)}”` : ""}` });
      if (r.done) break;
    }
    const r = await refreshCompare(report.id);
    setMeasure({ busy: false, text: r.ok ? "Done: your hook timing is in the comparison." : r.error });
    if (r.ok) setReport((p) => ({ ...p, ...r.report }));
  };

  const suggestions = useMemo(() => (report.kind === "profile" ? ["Isko track karo", "Meri reels se compare karo", "Hook ke baare mein batao"] : ["Iska script likh ke do", "Hook ko meri style mein likho", "Uske last 12 reels analyse karo"]), [report.kind]);
  useRegisterVoiceTarget({
    placeholder: "Ask about this link",
    typePlaceholder: "e.g. iska script likh ke do, ya ye reel itni kyun chali?",
    suggestions,
    busy: busy === "voice",
    busyText: "Working on it…",
    onSubmit: async (text) => {
      setBusy("voice");
      setNote(null);
      const r = await runReportCommand(report.id, text);
      setBusy(null);
      if (!r.ok) return setNote({ text: r.error, bad: true });
      if (r.report) { const next = r.report; setReport((p) => ({ ...p, ...next })); setPoints(next.points); setQuestions(next.questions); }
      if (r.hooks) setStyleHooks(r.hooks);
      if (r.tab) router.replace(`/link-lab/${report.id}?tab=${r.tab}`, { scroll: false });
      if (r.open) return router.push(r.open);
      if (r.changed && r.message?.startsWith("Report")) setReport((p) => ({ ...p, saved: r.message === "Report saved." }));
      setNote(r.answer ? { text: r.answer } : r.message ? { text: r.message, links: r.ideas ? [{ href: "/ideas", label: "Open the board" }] : undefined } : null);
    },
  });

  const x = m ? reelMetrics(m, report.usual, report.owner?.followers ?? null) : null;
  const o = report.owner;
  const failed = report.status === "failed";

  return (
    <div className="mx-auto max-w-[1500px] pb-56">
      <header className="pb-3 pt-1">
        <Link href="/link-lab" className="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-ink"><ChevronLeft className="size-4" />All reports</Link>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Link Lab</h1>
        <p className="text-sm text-muted-foreground">Drop any profile, reel or post. Say what you want to know. Get a report on exactly those points.</p>
      </header>

      <LinkBar compact url={url} onUrl={(v) => { setUrl(v); setBarError(null); }} onAnalyse={() => void analyse()} busy={barBusy} points={points} onPoints={setPoints} questions={questions} onQuestions={setQuestions} error={barError} actionLabel={sameLink && changed ? "Update" : "Analyse"} />

      {note && (
        <p role="status" aria-live="polite" className={cn("mt-4 flex flex-wrap items-start gap-x-3 gap-y-1 rounded-xl px-4 py-3 text-sm", note.bad ? "bg-destructive-soft text-destructive" : "bg-ink text-white")}>
          <span className="min-w-0 flex-1">{note.text}</span>
          {note.links?.map((l) => <Link key={l.href} href={l.href} className="font-semibold text-lime underline underline-offset-2">{l.label}</Link>)}
          <button aria-label="Dismiss" onClick={() => setNote(null)}><X className="size-4 opacity-70" /></button>
        </p>
      )}

      {ready && (["owner", "comments", "video"] as const).some((s) => report.stages[s]?.state === "failed") && (
        <section role="alert" className="mt-4 rounded-xl border border-[#f3c9a3] bg-orange-soft px-4 py-3 text-sm" aria-label="Parts that couldn't be read">
          <p className="font-semibold text-ink">Some parts of this report couldn’t be read</p>
          <ul className="mt-2 space-y-2">
            {(["owner", "comments", "video"] as const).filter((s) => report.stages[s]?.state === "failed").map((s) => (
              <li key={s} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="min-w-0 flex-1"><span className="font-medium text-ink">{{ owner: "Their recent reels", comments: "Comments", video: "The video" }[s]}:</span> <span className="text-[#7c4a14]">{report.stages[s]?.note}</span>{report.stages[s]?.detail && <span className="block text-xs text-muted-foreground">{report.stages[s]?.detail}</span>}</span>
                <button onClick={() => void retry(s)} disabled={busy === `retry-${s}`} className="rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">{busy === `retry-${s}` ? "Trying…" : "Try again"}</button>
                {diagnostics && <Link href={`/diagnostics?report=${report.id}`} className="text-xs font-semibold text-violet hover:underline">See the call</Link>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {failed ? (
        <section role="alert" className="surface mt-4 p-6 text-center">
          <h2 className="text-lg font-bold text-ink">Couldn’t read this link</h2>
          <p className="mx-auto mt-1 max-w-lg text-muted-foreground">{report.error ?? "Something went wrong."}</p>
          {isPausedCode(report.stages.media?.code) && examples.length > 0 && (
            <div className="mx-auto mt-5 max-w-2xl text-left">
              <p className="text-sm font-semibold text-ink">Try a sample reel instead</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {examples.slice(0, 4).map((e) => (
                  <button key={e.url} onClick={() => void analyseSample(e.url)} disabled={barBusy} className="rounded-xl border border-border bg-white p-3 text-left hover:border-ink disabled:opacity-60">
                    <p className="line-clamp-2 text-sm font-medium text-ink">{e.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">@{e.owner} · {formatCompact(e.views)} views</p>
                  </button>
                ))}
              </div>
            </div>
          )}
          <Link href="/link-lab" className={cn("mt-4 inline-block rounded-xl px-5 py-2.5 text-sm font-semibold", isPausedCode(report.stages.media?.code) ? "border border-border text-ink hover:border-ink" : "bg-ink text-white")}>Try another link</Link>
        </section>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-[272px_1fr]">
          <aside className="surface h-fit p-3 lg:sticky lg:top-4">
            {m ? (
              <div className={cn("relative flex aspect-[9/14] flex-col justify-end overflow-hidden rounded-xl bg-gradient-to-b p-3.5 text-white", gradientFor(m.shortcode))}>
                {m.thumbnailUrl && <Thumb src={m.thumbnailUrl} />}
                <div className="relative"><p className="line-clamp-3 text-[17px] font-bold leading-snug">“{m.hookText || m.caption.slice(0, 70)}”</p><p className="mt-1.5 text-xs text-white/75">@{o?.username} · {IST_DATE(m.takenAt)}{m.durationS ? ` · 0:${String(Math.round(m.durationS)).padStart(2, "0")}` : ""}</p></div>
              </div>
            ) : o ? (
              <div className="flex flex-col items-center rounded-xl bg-muted/70 px-3 py-8 text-center">
                <span className="grid size-16 place-items-center rounded-full bg-gradient-to-br from-lime to-sky text-xl font-bold text-ink">{o.username.slice(0, 2).toUpperCase()}</span>
                <p className="mt-3 font-bold text-ink">@{o.username}</p>
                {o.fullName && <p className="text-sm text-muted-foreground">{o.fullName}</p>}
                <p className="mt-1 text-sm text-muted-foreground">{formatCompact(o.followers)} followers</p>
              </div>
            ) : <div className="aspect-[9/14] animate-pulse rounded-xl bg-muted" />}

            {(m || report.usual) && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {(m ? [["Views", formatCompact(m.views)], ["vs their usual", x?.ratio != null ? `${x.ratio.toFixed(1)}×` : "—"], ["Likes", formatCompact(m.likes)], ["Comments", formatCompact(m.comments)]] : [["Followers", formatCompact(o?.followers)], ["Usual views", formatCompact(report.usual?.median)], ["Reels read", String(report.usual?.reelsRead ?? 0)], ["Posts best", report.usual?.postingWindow ?? "—"]]).map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-muted/70 px-3 py-2"><p className="text-[11px] text-muted-foreground">{k}</p><p className={cn("text-lg font-bold tabular-nums text-ink", k === "vs their usual" && x?.ratio != null && x.ratio >= 1.5 && "text-[#2f7d32]")}>{v}</p></div>
                ))}
              </div>
            )}
            <div className="mt-3 space-y-2">
              <button onClick={() => void makeIdeas()} disabled={!ready || busy === "ideas"} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-ink text-sm font-semibold text-white disabled:opacity-50">{busy === "ideas" ? <><Loader2 className="size-4 animate-spin" />Making ideas…</> : "Turn into ideas for me"}</button>
              <button onClick={() => void track()} disabled={!o || busy === "track"} className="h-11 w-full rounded-xl border border-border bg-white text-sm font-medium hover:bg-accent disabled:opacity-50">{busy === "track" ? "Tracking…" : `Track @${o?.username ?? "creator"}`}</button>
              <button onClick={() => void save()} aria-pressed={report.saved} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-white text-sm font-medium hover:bg-accent">{report.saved ? <><BookmarkCheck className="size-4 text-violet" />Saved</> : <><Bookmark className="size-4" />Save report</>}</button>
            </div>
          </aside>

          <div className="min-w-0">
            <nav role="tablist" aria-label="Report sections" className="flex max-w-full gap-1 overflow-x-auto rounded-2xl bg-white p-1 ring-1 ring-border sm:inline-flex">
              {REPORT_TABS.map((t) => (
                <Link key={t} href={`/link-lab/${report.id}?tab=${t}`} replace scroll={false} role="tab" aria-selected={tab === t} className={cn("shrink-0 rounded-xl px-4 py-2 text-sm font-semibold transition-all", tab === t ? "bg-violet text-white shadow-sm" : "text-muted-foreground hover:bg-accent hover:text-ink")}>
                  {TAB_LABELS[t]}{tab === t && <span className="sr-only"> (selected)</span>}
                </Link>
              ))}
            </nav>
            <div key={tab} className="mt-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
              {!ready ? <Progress report={report} diagnostics={diagnostics} /> : tab === "summary" ? <SummaryTab report={report} /> : tab === "metrics" ? <MetricsTab report={report} /> : tab === "comments" ? <CommentsTab report={report} onIdeas={() => void makeIdeas()} ideasBusy={busy === "ideas"} onMore={(n) => void moreComments(n)} moreBusy={busy === "more"} /> : tab === "hook" ? <HookTab report={report} styleHooks={styleHooks} onStyle={() => void makeStyle()} styleBusy={busy === "style"} onScript={() => void makeScript()} scriptBusy={busy === "script"} /> : <CompareTab report={report} me={me} onMeasure={() => void measureHooks()} measure={measure} onIdeas={() => void makeIdeas()} ideasBusy={busy === "ideas"} />}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
