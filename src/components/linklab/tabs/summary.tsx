import { formatCompact } from "@/lib/format";
import { pct } from "@/lib/linklab/comments";
import { reelMetrics } from "@/lib/linklab/metrics";
import { type PointId } from "@/lib/linklab/points";
import type { ReportData } from "@/lib/linklab/types";
import { Donut, PairBar, ReelBars } from "@/components/linklab/charts";
import { Card, Missing, SampleNote } from "@/components/linklab/tabs/shared";
import { cn } from "@/lib/utils";
import { HOOK_LABELS } from "@/lib/insights/features";

const MOOD_COLORS = { positive: "#6e56cf", question: "#8bb300", negative: "#f2994a", other: "#c9ccd6" } as const;
const MOOD_LABEL = { positive: "Positive", question: "Questions", negative: "Negative", other: "Other" } as const;
const n1 = (n: number) => `${n.toFixed(1).replace(/\.0$/, "")}`;

function ShortAnswer({ report }: { report: ReportData }) {
  const s = report.summary;
  if (!s) return null;
  const parts = s.highlight && s.text.includes(s.highlight) ? s.text.split(s.highlight) : [s.text];
  return (
    <section className="rounded-2xl bg-ink p-6 text-white" aria-label="Short answer">
      <p className="text-xs font-bold uppercase tracking-wider text-white/55">Short answer</p>
      <p className="mt-2 text-[19px] leading-relaxed sm:text-[22px]">
        {parts.length === 2 ? <>{parts[0]}<span className="font-semibold text-lime">{s.highlight}</span>{parts[1]}</> : s.text}
      </p>
      {s.by === "rules" && <p className="mt-3 text-xs text-white/50">Written from the numbers alone. Add a Gemini key for a fuller read.</p>}
    </section>
  );
}

function HookTimingCard({ report }: { report: ReportData }) {
  const v = report.video;
  const mine = report.compare?.basis.hookAtS ?? null;
  if (!v) return <Card title="Hook timing"><Missing report={report} stage="video" what="Hook timing" /></Card>;
  const max = Math.max(v.hookAtS, mine ?? 0, 3.5);
  return (
    <Card title="Hook timing" aside={v.by === "sample" ? "sample read" : "estimated from the video"}>
      <div className="relative mt-5 h-2 rounded-full bg-muted" aria-hidden>
        <div className="absolute inset-y-0 left-0 rounded-full bg-violet" style={{ width: `${(v.hookAtS / max) * 100}%` }} />
        {mine != null && <div className="absolute -top-1 h-4 w-0.5 bg-orange" style={{ left: `${(mine / max) * 100}%` }} />}
      </div>
      <div className="mt-2 flex justify-between text-sm">
        <span className="font-semibold text-violet">{n1(v.hookAtS)}s <span className="font-normal text-muted-foreground">theirs</span></span>
        {mine != null ? <span className="font-semibold text-[#b4600f]">{n1(mine)}s <span className="font-normal text-muted-foreground">your average</span></span> : <span className="text-xs text-muted-foreground">your average isn’t measured yet</span>}
      </div>
      <p className="mt-3 text-sm text-ink">{v.hasSpeech ? "Spoken" : "On screen"}: “{v.hookLine}”{v.hookKind === "both" ? " — also shown as text." : v.hookKind === "on-screen" ? " (text only)" : ""}</p>
    </Card>
  );
}

function MoodCard({ report }: { report: ReportData }) {
  const c = report.comments;
  if (!c || c.read === 0) return <Card title="Comment mood"><Missing report={report} stage="comments" what="Comment mood" /></Card>;
  const slices = (Object.keys(MOOD_COLORS) as (keyof typeof MOOD_COLORS)[]).map((k) => ({ label: MOOD_LABEL[k], value: c.mood[k], color: MOOD_COLORS[k] }));
  const top = c.asks[0];
  return (
    <Card title="Comment mood" aside={`${c.read} of ${formatCompact(c.total)} read`}>
      <div className="flex items-center gap-4">
        <Donut slices={slices} center={`${pct(c.mood.positive, c.read)}%`} size={120} label={`${pct(c.mood.positive, c.read)}% of comments are positive`} />
        <ul className="space-y-1 text-sm">
          {slices.filter((s) => s.value > 0).map((s) => <li key={s.label} className="flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: s.color }} />{s.label} <span className="font-semibold tabular-nums">{pct(s.value, c.read)}%</span></li>)}
        </ul>
      </div>
      {top && <p className="mt-3 text-sm text-muted-foreground">Top ask: <span className="text-ink">“{top.text}”</span></p>}
    </Card>
  );
}

function CompareCard({ report }: { report: ReportData }) {
  const c = report.compare;
  if (!c) return <Card title="Compared with your reels"><Missing report={report} stage="compare" what="The comparison" /></Card>;
  const t = c.theirs;
  const b = c.basis;
  return (
    <Card title={`vs ${b.label}`} aside={`${b.reels} reel${b.reels === 1 ? "" : "s"}`}>
      <div className="space-y-3.5">
        {t.hookAtS != null && <PairBar label="Hook at" theirs={t.hookAtS} yours={b.hookAtS} theirsText={n1(t.hookAtS)} yoursText={b.hookAtS != null ? n1(b.hookAtS) : "—"} unit="s" lowerIsBetter />}
        {t.length != null && <PairBar label="Length" theirs={t.length} yours={b.medianLength} theirsText={`${Math.round(t.length)}`} yoursText={b.medianLength != null ? `${Math.round(b.medianLength)}` : "—"} unit="s" />}
        {t.commentsPer1k != null && <PairBar label="Comments per 1K views" theirs={t.commentsPer1k} yours={b.commentsPer1k} theirsText={n1(t.commentsPer1k)} yoursText={b.commentsPer1k != null ? n1(b.commentsPer1k) : "—"} />}
        {t.hookAtS == null && <p className="text-xs text-muted-foreground">Hook timing needs the video read.</p>}
      </div>
    </Card>
  );
}

function ViewsCard({ report }: { report: ReportData }) {
  const m = report.media;
  if (!m || m.views == null) return <Card title="Views vs their usual"><p className="rounded-xl bg-muted/70 p-3 text-sm text-muted-foreground">Photos and carousels don’t show views, so there is no usual to compare with.</p></Card>;
  const x = reelMetrics(m, report.usual, report.owner?.followers ?? null);
  if (!report.usual || report.usual.recent.length === 0) return <Card title="Views vs their usual"><Missing report={report} stage="owner" what="Their usual views" /></Card>;
  const bars = [...report.usual.recent].reverse().map((r) => ({ code: r.shortcode, views: r.views, title: r.title }));
  return (
    <Card title="Views vs their usual" aside={x.rank ? `#${x.rank.position} of ${x.rank.of} recent reels` : undefined}>
      <p className="text-sm"><span className="text-2xl font-bold tabular-nums text-ink">{x.ratio != null ? `${n1(x.ratio)}×` : formatCompact(m.views)}</span> <span className="text-muted-foreground">their usual of {formatCompact(x.usual)}</span></p>
      <div className="mt-6"><ReelBars bars={bars} usual={x.usual} activeCode={m.shortcode} height={84} /></div>
    </Card>
  );
}

function AudioCard({ report }: { report: ReportData }) {
  const m = report.media;
  if (!m) return null;
  const v = report.video;
  return (
    <Card title="Audio">
      <p className="text-sm text-ink">{m.audio === "licensed" ? "Licensed / trending audio" : m.audio === "original" ? "Original audio" : "No audio information"}{m.audioName && m.audio === "licensed" ? ` — “${m.audioName}”` : ""}</p>
      {v ? <p className="mt-2 text-sm text-muted-foreground">{v.audio.description}{v.audio.music ? ` Music: ${v.audio.music}.` : ""}</p> : <p className="mt-2 text-xs text-muted-foreground">Read the video for what the sound is doing.</p>}
      <p className="mt-3 text-xs text-muted-foreground">Goonj doesn’t claim whether a sound is trending: Instagram doesn’t publish that.</p>
    </Card>
  );
}

function CaptionCard({ report }: { report: ReportData }) {
  const m = report.media;
  if (!m) return null;
  const cta = report.video?.cta ?? (/(comment|save|share|follow|dm|link in bio|batao|tag)/i.test(m.caption) ? "A call to action is in the caption" : null);
  return (
    <Card title="Caption & hashtags">
      <p className="text-sm text-ink">Opens with <span className="font-medium">“{m.hookText.slice(0, 120)}”</span> · {HOOK_LABELS[m.hookType].toLowerCase()} hook · {m.caption.length} characters</p>
      <p className="mt-2 text-sm text-muted-foreground">Call to action: {cta ?? "none found"}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">{m.hashtags.length ? m.hashtags.slice(0, 10).map((h) => <span key={h} className="rounded-full bg-sky-soft px-2.5 py-0.5 text-xs text-sky">{h}</span>) : <span className="text-sm text-muted-foreground">No hashtags</span>}</div>
    </Card>
  );
}

function TimeCard({ report }: { report: ReportData }) {
  const m = report.media;
  if (!m) return null;
  const day = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][m.weekday - 1];
  return (
    <Card title="Posting time">
      <p className="text-sm text-ink">Posted <span className="font-semibold">{day}, {m.postedHour % 12 || 12}:00 {m.postedHour < 12 ? "am" : "pm"} IST</span></p>
      <p className="mt-2 text-sm text-muted-foreground">Their reels usually do best on: {report.usual?.postingWindow ?? "not enough reels to say"}</p>
      <p className="mt-1 text-sm text-muted-foreground">Your best window: {report.compare?.yourWindow ?? "not enough of your reels to say"}</p>
    </Card>
  );
}

const CARDS: Record<PointId, (p: { report: ReportData }) => React.JSX.Element | null> = {
  hook_timing: HookTimingCard, comment_mood: MoodCard, compare_mine: CompareCard, views_vs_usual: ViewsCard, audio_trend: AudioCard, caption_hashtags: CaptionCard, posting_time: TimeCard,
};
const ORDER: PointId[] = ["hook_timing", "comment_mood", "compare_mine", "views_vs_usual", "audio_trend", "caption_hashtags", "posting_time"];

export function ProfileSummary({ report }: { report: ReportData }) {
  const u = report.usual;
  if (!u) return null;
  const bars = [...u.recent].reverse().map((r) => ({ code: r.shortcode, views: r.views, title: r.title }));
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Their last reels"><div className="mt-6"><ReelBars bars={bars} usual={u.median} activeCode={null} /></div><p className="mt-3 text-xs text-muted-foreground">{u.reelsRead} reels read, oldest to newest. The dashed line is their median.</p></Card>
      <Card title="What hooks work for them">
        <ul className="space-y-2.5">
          {u.hookMix.slice(0, 5).map((h) => (
            <li key={h.type} className="flex items-center gap-3 text-sm"><span className="w-28 shrink-0 text-ink">{HOOK_LABELS[h.type]}</span><div className="h-2 flex-1 rounded-full bg-muted"><div className="h-full rounded-full bg-violet" style={{ width: `${(h.medianViews / (u.hookMix[0]?.medianViews || 1)) * 100}%` }} /></div><span className="w-24 text-right tabular-nums text-muted-foreground">{formatCompact(h.medianViews)} · {h.reels} reel{h.reels === 1 ? "" : "s"}</span></li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted-foreground">Posts best: {u.postingWindow ?? "not enough reels to say"}</p>
      </Card>
    </div>
  );
}

export function SummaryTab({ report }: { report: ReportData }) {
  const points = ORDER.filter((p) => report.points.includes(p));
  const themes = report.comments?.themes ?? [];
  return (
    <div className="space-y-4">
      <SampleNote show={report.source === "sample"} />
      <ShortAnswer report={report} />
      {report.kind === "profile" ? <ProfileSummary report={report} /> : (
        points.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {points.map((p) => { const C = CARDS[p]; return <C key={p} report={report} />; })}
          </div>
        )
      )}
      {report.summary?.answers && report.summary.answers.length > 0 && (
        <Card title="Your questions">
          <ul className="space-y-3">{report.summary.answers.map((a) => <li key={a.question}><p className="text-sm font-semibold text-violet">{a.question}</p><p className="mt-0.5 text-sm text-ink">{a.answer}</p></li>)}</ul>
        </Card>
      )}
      {themes.length > 0 && (
        <Card title="Comment themes" aside={`from ${report.comments!.read} comments read`}>
          <div className="grid gap-3 sm:grid-cols-2">
            {themes.slice(0, 4).map((t) => (
              <div key={t.label} className="rounded-xl border border-border p-4">
                <div className="flex items-baseline justify-between gap-2"><p className="font-semibold text-ink">{t.label}</p><p className="text-lg font-bold tabular-nums text-ink">{t.count}</p></div>
                <p className={cn("mt-1 line-clamp-2 text-sm text-muted-foreground")}>“{t.example}”</p>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
