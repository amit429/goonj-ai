"use client";

import Link from "next/link";
import { Loader2, Ruler } from "lucide-react";
import { formatCompact } from "@/lib/format";
import { HOOK_LABELS, type HookType } from "@/lib/insights/features";
import { borrowFromCompare } from "@/lib/linklab/metrics";
import type { ReportData } from "@/lib/linklab/types";
import { PairBar } from "@/components/linklab/charts";
import { Card, Missing, Stat } from "@/components/linklab/tabs/shared";

export type Me = { username: string; followers: number; medianViews: number | null; hookMix: { type: string; reels: number; medianViews: number }[]; window: string | null; source: "sample" | "hiker" };
const n1 = (n: number | null) => (n == null ? "—" : n.toFixed(1).replace(/\.0$/, ""));

export function CompareTab({ report, me, onMeasure, measure, onIdeas, ideasBusy }: { report: ReportData; me: Me | null; onMeasure: () => void; measure: { busy: boolean; text: string | null }; onIdeas: () => void; ideasBusy: boolean }) {
  if (!me) return <Card title="Compare with you"><p className="text-sm text-muted-foreground">Connect your own Instagram account in onboarding first, so there is something to compare with.</p></Card>;

  if (report.kind === "profile") {
    const u = report.usual;
    if (!u) return <Missing report={report} stage="owner" what="Their reels" />;
    const theirTop = u.hookMix[0];
    const myTop = me.hookMix[0];
    return (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label={`@${report.owner?.username} followers`} value={formatCompact(report.owner?.followers)} sub={`you ${formatCompact(me.followers)}`} />
          <Stat label="Usual views" value={formatCompact(u.median)} sub={`you ${formatCompact(me.medianViews)}`} />
          <Stat label="Their best hook" value={theirTop ? HOOK_LABELS[theirTop.type] : "—"} sub={theirTop ? `${formatCompact(theirTop.medianViews)} median` : undefined} />
          <Stat label="Your best hook" value={myTop ? HOOK_LABELS[myTop.type as HookType] : "—"} sub={myTop ? `${formatCompact(myTop.medianViews)} median` : undefined} />
        </div>
        <Card title="Posting window"><p className="text-sm text-ink">They do best on <span className="font-semibold">{u.postingWindow ?? "—"}</span>; you on <span className="font-semibold">{me.window ?? "—"}</span>.</p></Card>
        <Card title="Hook types side by side">
          <div className="grid gap-4 md:grid-cols-2">
            {[{ t: `@${report.owner?.username}`, mix: u.hookMix }, { t: "You", mix: me.hookMix }].map((col) => (
              <div key={col.t}><p className="mb-2 text-sm font-semibold text-ink">{col.t}</p><ul className="space-y-1.5 text-sm">{col.mix.slice(0, 5).map((h) => <li key={h.type} className="flex justify-between"><span>{HOOK_LABELS[h.type as HookType]} <span className="text-muted-foreground">· {h.reels}</span></span><span className="tabular-nums text-muted-foreground">{formatCompact(h.medianViews)}</span></li>)}</ul></div>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  const c = report.compare;
  if (!c) return <Missing report={report} stage="compare" what="The comparison" />;
  const t = c.theirs;
  const b = c.basis;
  const fallback = b.label === "your reels";
  const lines = borrowFromCompare(c);
  return (
    <div className="space-y-4">
      <Card title={`This reel against ${b.label}`} aside={`${b.reels} of your reels`}>
        {fallback && c.theirs.hookLabel && <p className="mb-3 rounded-lg bg-muted/70 px-3 py-2 text-xs text-muted-foreground">You have fewer than 3 {t.hookLabel.toLowerCase()} reels, so this uses all your reels.</p>}
        <div className="grid gap-x-10 gap-y-5 md:grid-cols-2">
          {t.hookAtS != null ? <PairBar label="Hook lands at" theirs={t.hookAtS} yours={b.hookAtS} theirsText={n1(t.hookAtS)} yoursText={n1(b.hookAtS)} unit="s" lowerIsBetter /> : <p className="text-sm text-muted-foreground">Their hook timing wasn’t read (see the Hook &amp; script tab).</p>}
          {t.length != null && <PairBar label="Length" theirs={t.length} yours={b.medianLength} theirsText={`${Math.round(t.length)}`} yoursText={b.medianLength != null ? `${Math.round(b.medianLength)}` : "—"} unit="s" />}
          {t.ratio != null && <PairBar label="Views vs own usual" theirs={t.ratio} yours={b.medianRatio} theirsText={`${n1(t.ratio)}×`} yoursText={b.medianRatio != null ? `${n1(b.medianRatio)}×` : "—"} />}
          {t.commentsPer1k != null && <PairBar label="Comments per 1K views" theirs={t.commentsPer1k} yours={b.commentsPer1k} theirsText={n1(t.commentsPer1k)} yoursText={n1(b.commentsPer1k)} />}
        </div>
        <p className="mt-4 flex items-center gap-4 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-violet" />Theirs</span><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[#b9bcc6]" />Yours</span></p>
      </Card>

      {b.hookAtS == null && (
        <Card title="Your hook timing isn’t measured yet">
          <p className="text-sm text-muted-foreground">To compare how fast your hooks land, Goonj reads the video of {c.hookReads === 0 ? "five of your latest reels" : "a few more of your reels"} once. {me.source === "hiker" ? "With live data this costs 1 HikerAPI request and one Gemini read per reel (5 in total)." : "On sample data this costs nothing."}</p>
          <button onClick={onMeasure} disabled={measure.busy} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{measure.busy ? <Loader2 className="size-4 animate-spin" /> : <Ruler className="size-4 text-lime" />}{measure.busy ? "Reading your reels…" : "Measure my hooks"}</button>
          {measure.text && <p role="status" className="mt-2 text-sm text-muted-foreground">{measure.text}</p>}
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="What to borrow">
          {lines.length ? <ul className="space-y-2 text-sm">{lines.map((l) => <li key={l} className="flex gap-2 text-ink"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-violet" />{l}</li>)}</ul> : <p className="text-sm text-muted-foreground">Nothing stands out: this reel is close to how yours already perform.</p>}
          <p className="mt-3 text-xs text-muted-foreground">Every line is built from the numbers above, not guessed.</p>
        </Card>
        <Card title="Your closest reels" aside="same kind of hook, nearest length">
          {c.closest.length ? <ul className="space-y-2 text-sm">{c.closest.map((r) => <li key={r.shortcode} className="flex items-center gap-3"><span className="flex-1 truncate text-ink">{r.title}</span><span className="text-xs tabular-nums text-muted-foreground">{r.durationS ? `${Math.round(r.durationS)}s · ` : ""}{formatCompact(r.views)} views</span><Link href={`/link-lab?url=${encodeURIComponent(r.permalink)}`} className="text-xs font-semibold text-violet hover:underline">Report</Link></li>)}</ul> : <p className="text-sm text-muted-foreground">No close match among your reels.</p>}
        </Card>
      </div>

      <Card title="Posting window"><p className="text-sm text-ink">Their reels do best on <span className="font-semibold">{c.theirWindow ?? "—"}</span>; yours on <span className="font-semibold">{c.yourWindow ?? "—"}</span>.</p></Card>
      <div><button onClick={onIdeas} disabled={ideasBusy} className="rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{ideasBusy ? "Making ideas…" : "Turn this into ideas for me"}</button></div>
    </div>
  );
}
