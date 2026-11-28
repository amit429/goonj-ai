"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { formatCompact } from "@/lib/format";
import { COMMENT_SIZES, commentRequests, pct } from "@/lib/linklab/comments";
import { MOODS, type Mood, type ReportData } from "@/lib/linklab/types";
import { Donut, Meter } from "@/components/linklab/charts";
import { Card, Missing } from "@/components/linklab/tabs/shared";
import { cn } from "@/lib/utils";

const COLORS: Record<Mood, string> = { positive: "#6e56cf", question: "#8bb300", negative: "#f2994a", other: "#c9ccd6" };
const LABELS: Record<Mood, string> = { positive: "Positive", question: "Asking for something", negative: "Doubts", other: "Other" };
const PILL: Record<Mood, string> = { positive: "bg-violet-soft text-violet", question: "bg-lime-soft text-[#3f5a00]", negative: "bg-orange-soft text-[#b4600f]", other: "bg-muted text-muted-foreground" };

export function CommentsTab({ report, onIdeas, ideasBusy, onMore, moreBusy }: { report: ReportData; onIdeas: () => void; ideasBusy: boolean; onMore: (limit: number) => void; moreBusy: boolean }) {
  const c = report.comments;
  const [mood, setMood] = useState<Mood | "all">("all");
  const [theme, setTheme] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);

  if (report.kind === "profile") {
    return <Card title="Comments are read one reel at a time"><p className="text-sm text-muted-foreground">Open any reel from the Metrics tab to read its comments and what people ask for.</p></Card>;
  }
  if (!c || c.read === 0) return <Missing report={report} stage="comments" what="Comments" />;

  const rows = c.rows.filter((r) => (mood === "all" || r.mood === mood) && (!theme || r.theme === theme));
  const maxTheme = Math.max(...c.themes.map((t) => t.count), 1);
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card title="Mood" aside={c.by === "gemini" ? "read with Gemini" : "read by rules"}>
          <div className="flex justify-center"><Donut slices={MOODS.map((k) => ({ label: LABELS[k], value: c.mood[k], color: COLORS[k] }))} center={`${pct(c.mood.positive, c.read)}%`} label={`${pct(c.mood.positive, c.read)}% positive`} /></div>
          <ul className="mt-3 space-y-1.5 text-sm">
            {MOODS.map((k) => (
              <li key={k}><button onClick={() => setMood(mood === k ? "all" : k)} aria-pressed={mood === k} className={cn("flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left hover:bg-accent", mood === k && "bg-accent")}>
                <span className="size-2.5 rounded-sm" style={{ background: COLORS[k] }} />{LABELS[k]}<span className="ml-auto font-semibold tabular-nums">{c.mood[k]} · {pct(c.mood[k], c.read)}%</span>
              </button></li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">Read {c.read} of {formatCompact(c.total)} comments: a sample, in Instagram’s own order (the most prominent first), not all of them.</p>
          {c.total > c.read && (
            <div className="mt-2">
              {!choosing ? (
                <button onClick={() => setChoosing(true)} disabled={moreBusy} className="text-sm font-semibold text-violet hover:underline disabled:opacity-60">{moreBusy ? "Reading more…" : "Read more comments"}</button>
              ) : (
                <div role="group" aria-label="How many comments to read" className="space-y-1.5">
                  {COMMENT_SIZES.filter((n) => n > c.read).map((n) => {
                    const target = Math.min(n, c.total);
                    const cost = commentRequests(target, c.read);
                    return (
                      <button key={n} onClick={() => { setChoosing(false); onMore(n); }} className="flex w-full items-center justify-between rounded-lg border border-border px-3 py-2 text-left text-sm hover:border-ink">
                        <span className="font-medium text-ink">Read {formatCompact(target)}{target < n ? " (all)" : ""}</span>
                        <span className="text-xs text-muted-foreground">{report.source === "sample" ? "free · sample data" : `about ${cost} more HikerAPI request${cost === 1 ? "" : "s"}`}</span>
                      </button>
                    );
                  })}
                  <button onClick={() => setChoosing(false)} className="text-xs text-muted-foreground hover:text-ink">Cancel</button>
                </div>
              )}
            </div>
          )}
        </Card>

        <Card title="What they talk about" aside="tap a theme to filter">
          {c.themes.length === 0 ? <p className="text-sm text-muted-foreground">No clear themes in the comments read.</p> : (
            <ul className="space-y-2.5">
              {c.themes.map((t) => (
                <li key={t.label}>
                  <button onClick={() => setTheme(theme === t.label ? null : t.label)} aria-pressed={theme === t.label} className={cn("w-full rounded-xl border p-3 text-left transition-colors", theme === t.label ? "border-ink bg-accent" : "border-border hover:border-ink/40")}>
                    <div className="flex items-center gap-3"><span className="flex-1 font-semibold text-ink">{t.label}</span><Meter value={t.count} max={maxTheme} /><span className="w-16 text-right text-sm tabular-nums text-muted-foreground">{t.count} · {pct(t.count, c.read)}%</span></div>
                    <p className="mt-1 line-clamp-1 text-sm text-muted-foreground">“{t.example}”</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {c.asks.length > 0 && (
        <Card title="What people asked for" aside="your next ideas are here">
          <ul className="space-y-2">
            {c.asks.map((a, i) => (
              <li key={i} className="flex items-start gap-3 rounded-lg bg-muted/60 px-3 py-2 text-sm"><span className="flex-1 text-ink">“{a.text}”</span><span className="shrink-0 text-xs text-muted-foreground">@{a.user} · {a.likes} likes</span></li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={onIdeas} disabled={ideasBusy} className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{ideasBusy ? "Making ideas…" : "Turn these asks into ideas"}</button>
            <button onClick={() => { void navigator.clipboard?.writeText(c.asks.map((a) => a.text).join("\n")); toast.success("Questions copied"); }} className="inline-flex items-center gap-1.5 rounded-xl border border-border px-4 py-2 text-sm font-medium hover:bg-accent"><Copy className="size-4" />Copy questions</button>
          </div>
        </Card>
      )}

      <Card title={`Comments${mood !== "all" || theme ? ` · ${rows.length} shown` : ""}`} aside={(mood !== "all" || theme) ? <button onClick={() => { setMood("all"); setTheme(null); }} className="font-semibold text-violet hover:underline">Clear filters</button> : `${c.read} read`}>
        {rows.length === 0 ? <p className="text-sm text-muted-foreground">No comments match these filters.</p> : (
          <ul className="divide-y divide-border">
            {rows.map((r) => (
              <li key={r.id} className="flex items-start gap-3 py-2.5 text-sm">
                <span className={cn("mt-0.5 shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold", PILL[r.mood])}>{LABELS[r.mood].split(" ")[0]}</span>
                <span className="flex-1 text-ink">{r.text}{r.theme && <span className="ml-2 text-xs text-muted-foreground">· {r.theme}</span>}</span>
                <span className="shrink-0 text-xs text-muted-foreground">@{r.user} · {r.likes}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
