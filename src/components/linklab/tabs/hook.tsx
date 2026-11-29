"use client";

import { useState, useTransition } from "react";
import { Bookmark, Copy, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { saveHook } from "@/actions/ideas";
import { formatCompact } from "@/lib/format";
import { HOOK_LABELS } from "@/lib/insights/features";
import type { ReportData, VideoRead } from "@/lib/linklab/types";
import { Card, Missing, SampleNote } from "@/components/linklab/tabs/shared";
import { cn } from "@/lib/utils";

const LABEL_COLOR: Record<string, string> = { Hook: "bg-violet", Setup: "bg-sky", Proof: "bg-orange", Payoff: "bg-[#2f9e57]", Ask: "bg-lime", Other: "bg-[#b9bcc6]" };
const n1 = (n: number) => n.toFixed(1).replace(/\.0$/, "");

function Timeline({ v, total }: { v: VideoRead; total: number }) {
  const [at, setAt] = useState<number | null>(null);
  const end = Math.max(total, ...v.structure.map((s) => s.to), 1);
  const seg = at != null ? v.structure[at] : null;
  return (
    <div onMouseLeave={() => setAt(null)}>
      <div className="relative h-10 overflow-hidden rounded-lg bg-muted" role="group" aria-label="How the reel is built, second by second">
        {v.structure.map((s, i) => (
          <button
            key={i} type="button"
            onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)}
            aria-label={`${s.label}, ${n1(s.from)} to ${n1(s.to)} seconds: ${s.what}`}
            className={cn("absolute inset-y-0 flex items-center justify-center text-[11px] font-semibold text-white outline-none transition-[filter,opacity]", LABEL_COLOR[s.label] ?? "bg-muted", s.label === "Ask" && "text-ink", at != null && at !== i && "opacity-55", at === i && "brightness-95 ring-2 ring-inset ring-ink")}
            style={{ left: `${(s.from / end) * 100}%`, width: `${Math.max(((s.to - s.from) / end) * 100, 2)}%` }}
          >
            <span className="truncate px-1">{s.label}</span>
          </button>
        ))}
        <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-lime shadow-[0_0_0_1px_#0b0b0f]" style={{ left: `${(v.hookAtS / end) * 100}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted-foreground tabular-nums"><span>0s</span><span className="font-medium text-ink">Hook lands at {n1(v.hookAtS)}s</span><span>{Math.round(end)}s</span></div>
      <p role="status" className="mt-2 min-h-10 rounded-lg bg-muted/60 px-3 py-2 text-sm text-ink">
        {seg ? <><span className="font-semibold">{seg.label} · {n1(seg.from)}–{n1(seg.to)}s</span> <span className="text-muted-foreground">({n1(seg.to - seg.from)}s)</span>: {seg.what}</> : <span className="text-muted-foreground">Hover a part of the timeline to see what happens in it.</span>}
      </p>
    </div>
  );
}

export function HookTab({ report, styleHooks, onStyle, styleBusy, onScript, scriptBusy }: { report: ReportData; styleHooks: { text: string; why: string }[] | null; onStyle: () => void; styleBusy: boolean; onScript: () => void; scriptBusy: boolean }) {
  const v = report.video;
  const m = report.media;
  const [, start] = useTransition();
  const save = (text: string) => start(async () => { const r = await saveHook(text, null, "script"); if (r.ok) toast.success(r.saved ? "Hook saved to your shelf" : "Already saved"); else toast.error(r.error); });

  if (report.kind === "profile") {
    const u = report.usual;
    if (!u) return <Missing report={report} stage="owner" what="Their hooks" />;
    const top = [...u.recent].sort((a, b) => b.views - a.views).slice(0, 5);
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Their best hooks (by caption)">
          <ol className="space-y-2.5">{top.map((r, i) => <li key={r.shortcode} className="flex gap-3 text-sm"><span className="w-5 text-right font-bold text-muted-foreground">{i + 1}</span><span className="flex-1"><span className="font-medium text-ink">“{r.title}”</span><span className="block text-xs text-muted-foreground">{HOOK_LABELS[r.hookType]} · {formatCompact(r.views)} views</span></span><button aria-label="Save hook" onClick={() => save(r.title)} className="text-muted-foreground hover:text-ink"><Bookmark className="size-4" /></button></li>)}</ol>
        </Card>
        <Card title="Hook types, by how they perform"><ul className="space-y-2 text-sm">{u.hookMix.map((h) => <li key={h.type} className="flex justify-between"><span className="text-ink">{HOOK_LABELS[h.type]} <span className="text-muted-foreground">· {h.reels} reel{h.reels === 1 ? "" : "s"}</span></span><span className="tabular-nums text-muted-foreground">{formatCompact(h.medianViews)} median</span></li>)}</ul><p className="mt-3 text-xs text-muted-foreground">Open one of their reels from Metrics to read its video: when the hook lands, what is said and shown.</p></Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <SampleNote show={v?.by === "sample"} />
      {!v ? (
        <>
          <Missing report={report} stage="video" what="The video read" />
          {m && <Card title="From the caption"><p className="text-sm text-ink">Opens with “{m.hookText}” · {HOOK_LABELS[m.hookType]} hook</p></Card>}
        </>
      ) : (
        <>
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">The hook · {v.hookKind === "both" ? "spoken and on screen" : v.hookKind} · {HOOK_LABELS[v.hookType]}</p>
                <p className="mt-1 text-[22px] font-bold leading-snug tracking-tight text-ink">“{v.hookLine}”</p>
              </div>
              <div className="rounded-xl bg-lime-soft px-4 py-2 text-center"><p className="text-2xl font-bold tabular-nums text-ink">{n1(v.hookAtS)}s</p><p className="text-xs text-muted-foreground">until it lands{v.by === "gemini" ? " (est.)" : ""}</p></div>
            </div>
            <div className="mt-5"><Timeline v={v} total={m?.durationS ?? 0} /></div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
            <Card title="How it’s built">
              <ol className="space-y-2.5">
                {v.structure.map((s, i) => (
                  <li key={i} className="flex gap-3 text-sm"><span className={cn("mt-0.5 h-5 w-16 shrink-0 rounded text-center text-[11px] font-bold leading-5 text-white", LABEL_COLOR[s.label], s.label === "Ask" && "text-ink")}>{s.label}</span><span className="w-20 shrink-0 tabular-nums text-muted-foreground">{n1(s.from)}–{n1(s.to)}s</span><span className="flex-1 text-ink">{s.what}</span></li>
                ))}
              </ol>
            </Card>
            <Card title="Transcript" aside={v.language}>
              {v.hasSpeech && v.transcript.length ? (
                <>
                  <ul className="space-y-2 text-sm">{v.transcript.map((t, i) => <li key={i} className="flex gap-3"><span className="w-16 shrink-0 tabular-nums text-muted-foreground">{n1(t.from)}s</span><span className="text-ink">{t.text}</span></li>)}</ul>
                  <button onClick={() => { void navigator.clipboard?.writeText(v.transcript.map((t) => t.text).join("\n")); toast.success("Transcript copied"); }} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-violet hover:underline"><Copy className="size-3.5" />Copy transcript</button>
                </>
              ) : <p className="text-sm text-muted-foreground">No speech in this reel: it is carried by on-screen text and the sound.</p>}
            </Card>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Card title="On-screen text">{v.onScreenText.length ? <ul className="space-y-1.5 text-sm">{v.onScreenText.map((t, i) => <li key={i} className="flex gap-2"><span className="w-12 shrink-0 tabular-nums text-muted-foreground">{n1(t.at)}s</span><span className="text-ink">“{t.text}”</span></li>)}</ul> : <p className="text-sm text-muted-foreground">No text overlays.</p>}</Card>
            <Card title="Shots & pace"><p className="text-sm text-ink">{v.shots.style}</p><p className="mt-1 text-sm text-muted-foreground">{v.shots.setting}</p><p className="mt-2 text-sm text-ink">About {v.shots.cuts} cuts{m?.durationS ? ` in ${Math.round(m.durationS)}s` : ""}</p></Card>
            <Card title="Audio & call to action"><p className="text-sm text-ink">{v.audio.description}{v.audio.music ? ` Music: ${v.audio.music}.` : ""}</p><p className="mt-2 text-sm text-muted-foreground">Call to action: {v.cta ?? "none"}</p></Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Why it works"><ul className="space-y-2 text-sm">{v.whyItWorks.map((w) => <li key={w} className="flex gap-2 text-ink"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-violet" />{w}</li>)}</ul></Card>
            <Card title="Hooks you can borrow" aside="the pattern, not the words"><ul className="space-y-2">{v.hooksToBorrow.map((h) => <li key={h} className="flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-2 text-sm text-ink"><span className="flex-1">{h}</span><button aria-label={`Save hook ${h}`} onClick={() => save(h)} className="text-muted-foreground hover:text-ink"><Bookmark className="size-4" /></button></li>)}</ul></Card>
          </div>
        </>
      )}

      {m && (
        <Card title="Make it yours">
          <div className="flex flex-wrap gap-2">
            <button onClick={onStyle} disabled={styleBusy} className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{styleBusy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4 text-lime" />}Write this hook in my style</button>
            <button onClick={onScript} disabled={scriptBusy} className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-accent disabled:opacity-60">{scriptBusy ? <Loader2 className="size-4 animate-spin" /> : null}Write my script from this reel</button>
          </div>
          {styleHooks && (
            <ul className="mt-4 space-y-2" aria-label="Hooks in your style">
              {styleHooks.map((h) => <li key={h.text} className="flex items-start gap-3 rounded-xl border border-border p-3"><span className="flex-1"><span className="block font-semibold text-ink">“{h.text}”</span><span className="block text-xs text-muted-foreground">{h.why}</span></span><button onClick={() => save(h.text)} className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-semibold hover:bg-accent"><Bookmark className="size-3.5" />Save</button></li>)}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
