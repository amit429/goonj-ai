"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Bookmark, BookmarkCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteReport, startReport, toggleSaved } from "@/actions/linklab";
import { LinkBar } from "@/components/linklab/link-bar";
import { LinkLabArt } from "@/components/linklab/link-lab-art";
import { useRegisterVoiceTarget } from "@/components/voice/voice-target";
import { formatCompact } from "@/lib/format";
import { DEFAULT_POINTS, parsePointsRules, pointLabel, type PointId } from "@/lib/linklab/points";
import { findLinkInText } from "@/lib/linklab/url";
import type { ReportListItem } from "@/server/linklab/reports";
import { cn } from "@/lib/utils";

type Example = { url: string; owner: string; title: string; views: number };
const ago = (iso: string) => {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};
const KIND: Record<string, string> = { reel: "Reel", post: "Post", profile: "Profile" };

export function LinkLabHome({ reports, examples, initialUrl, liveKey }: { reports: ReportListItem[]; examples: Example[]; initialUrl: string; liveKey: boolean }) {
  const router = useRouter();
  const [url, setUrl] = useState(initialUrl);
  const [points, setPoints] = useState<PointId[]>(DEFAULT_POINTS);
  const [questions, setQuestions] = useState<string[]>([]);
  const [spoken, setSpoken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "saved">("all");
  const [, startTransition] = useTransition();

  const analyse = async (target = url) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const r = await startReport(target, points, questions);
    if (!r.ok) {
      setBusy(false);
      return setError(r.error);
    }
    router.push(`/link-lab/${r.id}`);
  };

  // Voice: say what to find out ("hook kitni jaldi aaya, comments ka mood…"). Words that match no point become your own point.
  useRegisterVoiceTarget({
    placeholder: "Say what you want to know about this link",
    typePlaceholder: "e.g. hook kitni jaldi aaya, comments ka mood, aur meri reels se compare karo",
    suggestions: ["Hook kitni jaldi aaya?", "Comments ka mood batao", "Meri reels se compare karo"],
    busy,
    busyText: "Starting the report…",
    onSubmit: async (text) => {
      setSpoken(text);
      const found = findLinkInText(text);
      if (found) setUrl(found);
      const ids = parsePointsRules(text);
      if (ids.length) setPoints((prev) => [...new Set([...(spoken ? [] : prev), ...ids])]);
      else if (!found && text.trim().length > 8 && !/^(analy[sz]e|shuru|start)/i.test(text.trim())) setQuestions((q) => (q.includes(text.trim()) ? q : [...q, text.trim()].slice(-4)));
      if (/\b(analy[sz]e|shuru karo|start karo|report banao)\b/i.test(text) && (found || url)) void analyse(found ?? url);
    },
  });

  const shown = useMemo(() => reports.filter((r) => filter === "all" || r.saved), [reports, filter]);
  const savedCount = reports.filter((r) => r.saved).length;

  return (
    <div className="mx-auto max-w-[1400px] pb-56">
      <header className="pb-5 pt-1">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Link Lab</h1>
        <p className="text-sm text-muted-foreground">Drop any profile, reel or post. Say what you want to know. Get a report on exactly those points.</p>
      </header>

      <LinkBar url={url} onUrl={(v) => { setUrl(v); setError(null); }} onAnalyse={() => void analyse()} busy={busy} points={points} onPoints={setPoints} questions={questions} onQuestions={setQuestions} spoken={spoken} error={error} />

      {reports.length === 0 && (
        <section className="surface mt-4 flex flex-col items-center px-6 py-8 text-center">
          <LinkLabArt />
          <h2 className="mt-3 text-xl font-bold tracking-tight text-ink">See exactly how any reel or page works</h2>
          <p className="mt-1 max-w-xl text-muted-foreground">Paste a link and Goonj reads the numbers, the comments and the video itself, then puts it next to your own reels.</p>
          <ol className="mt-5 grid max-w-2xl gap-2 text-left sm:grid-cols-3">
            {["Paste a reel, post or profile link", "Pick what you want to know, or say it", "Read the report, then turn it into ideas or a script"].map((s, i) => (
              <li key={s} className="flex items-start gap-2 rounded-xl bg-muted/70 p-3 text-sm text-ink"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-violet text-xs font-bold text-white">{i + 1}</span>{s}</li>
            ))}
          </ol>
        </section>
      )}

      <section className="mt-5" aria-label="Try an example">
        <h2 className="text-sm font-semibold text-ink">{liveKey ? "Or try a sample reel (costs nothing)" : "Try a sample reel"}</h2>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {examples.map((e) => (
            <button key={e.url} onClick={() => { setUrl(e.url); setError(null); }} className="rounded-xl border border-border bg-white p-3 text-left hover:border-ink">
              <p className="line-clamp-2 text-sm font-medium text-ink">{e.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">@{e.owner} · {formatCompact(e.views)} views</p>
            </button>
          ))}
        </div>
        {!liveKey && <p className="mt-2 text-xs text-muted-foreground">With no HIKERAPI_KEY set, Link Lab reads these bundled sample reels. Add a key to read any public Instagram link.</p>}
      </section>

      {reports.length > 0 && (
        <section className="mt-6" aria-label="Your reports">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-ink">Your reports</h2>
            <div role="tablist" aria-label="Report filter" className="inline-flex rounded-xl bg-white p-0.5 text-sm ring-1 ring-border">
              {(["all", "saved"] as const).map((f) => (
                <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} className={cn("rounded-lg px-3 py-1 font-medium capitalize", filter === f ? "bg-ink text-white" : "text-muted-foreground hover:text-ink")}>{f === "saved" ? `Saved ${savedCount}` : `All ${reports.length}`}</button>
              ))}
            </div>
          </div>
          {shown.length === 0 ? (
            <p className="surface mt-3 p-6 text-center text-sm text-muted-foreground">No saved reports yet. Open one and tap “Save report”.</p>
          ) : (
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((r) => (
                <li key={r.id} className="group surface relative p-4">
                  <Link href={`/link-lab/${r.id}`} className="block">
                    <p className="flex items-center gap-2 text-xs"><span className="rounded-md bg-violet-soft px-2 py-0.5 font-bold text-violet">{KIND[r.kind] ?? "Link"}</span>{r.username && <span className="text-muted-foreground">@{r.username}</span>}{r.status !== "ready" && <span className={cn("rounded-md px-2 py-0.5 font-semibold", r.status === "failed" ? "bg-destructive-soft text-destructive" : "bg-orange-soft text-[#b4600f]")}>{r.status === "failed" ? "Failed" : "Unfinished"}</span>}</p>
                    <h3 className="mt-2 line-clamp-2 pr-14 font-semibold leading-snug text-ink">{r.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">{r.views != null ? `${formatCompact(r.views)} views · ` : ""}{ago(r.createdAt)}</p>
                    {r.points.length > 0 && <p className="mt-2 line-clamp-1 text-xs text-muted-foreground">{r.points.map(pointLabel).join(" · ")}</p>}
                  </Link>
                  <div className="absolute right-3 top-3 flex gap-1">
                    <button aria-label={r.saved ? "Unsave report" : "Save report"} aria-pressed={r.saved} onClick={() => startTransition(async () => { await toggleSaved(r.id); })} className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-ink">{r.saved ? <BookmarkCheck className="size-4 text-violet" /> : <Bookmark className="size-4" />}</button>
                    <button aria-label={`Delete report ${r.title}`} onClick={() => startTransition(async () => { await deleteReport(r.id); toast.success("Report deleted"); })} className="grid size-8 place-items-center rounded-md text-muted-foreground opacity-0 hover:bg-accent hover:text-destructive focus:opacity-100 group-hover:opacity-100"><Trash2 className="size-4" /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
