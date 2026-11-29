"use client";

import Link from "next/link";
import { CalendarClock, Camera, Plus, Star } from "lucide-react";
import type { BriefListItem } from "@/server/research/store";
import { cn } from "@/lib/utils";

export type ResearchTab = "briefs" | "saved" | "scheduled";
const TABS: { id: ResearchTab; label: string }[] = [{ id: "briefs", label: "Briefs" }, { id: "saved", label: "Saved" }, { id: "scheduled", label: "Scheduled" }];

const when = (iso: string) => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days < 1) return "today";
  if (days < 7) return new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "Asia/Kolkata" }).format(new Date(iso));
  if (days < 14) return "last week";
  return new Intl.DateTimeFormat("en-IN", { month: "short", day: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(iso));
};

const EMPTY: Record<ResearchTab, string> = {
  briefs: "Your research will be listed here. Ask anything about brands, rates, rules or what is working on Instagram.",
  saved: "Briefs you save to your library show up here.",
  scheduled: "Briefs you set to re-run monthly show up here, with the date of their next refresh.",
};

/** Page frame: title, the three tabs, and the list of briefs beside whatever is open. */
export function ResearchShell({ briefs, tab, activeId, children }: { briefs: BriefListItem[]; tab: ResearchTab; activeId: string | null; children: React.ReactNode }) {
  const shown = briefs.filter((b) => (tab === "saved" ? b.saved : tab === "scheduled" ? !!b.schedule : true));
  const q = (t: ResearchTab) => (t === "briefs" ? "" : `?tab=${t}`);
  return (
    <div className="mx-auto max-w-[1700px] pb-56">
      <header className="flex flex-col gap-3 pb-5 pt-1 md:flex-row md:items-center md:justify-between md:gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Web research</h1>
          <p className="text-sm text-muted-foreground">Market questions answered from the web, and Instagram facts from real data. Every point with its source.</p>
        </div>
        <nav role="tablist" aria-label="Research sections" className="inline-flex shrink-0 gap-1 self-start md:self-auto rounded-2xl bg-white p-1 ring-1 ring-border">
          {TABS.map((t) => (
            <Link key={t.id} href={`${activeId ? `/research/${activeId}` : "/research"}${q(t.id)}`} replace scroll={false} role="tab" aria-selected={tab === t.id} className={cn("rounded-xl px-4 py-2 text-sm font-semibold transition-all", tab === t.id ? "bg-ink text-white shadow-sm" : "text-muted-foreground hover:bg-accent hover:text-ink")}>
              {t.label}{tab === t.id && <span className="sr-only"> (selected)</span>}
            </Link>
          ))}
        </nav>
      </header>

      <div className="grid gap-4 lg:grid-cols-[272px_1fr]">
        <aside className="surface h-fit p-2.5 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto" aria-label="Your briefs">
          <Link href="/research" className="mb-1.5 flex items-center gap-2 rounded-xl border border-dashed border-border px-3 py-2 text-sm font-medium text-muted-foreground hover:border-ink hover:text-ink"><Plus className="size-4" />New research</Link>
          {shown.length === 0 ? (
            <p className="px-3 py-6 text-sm leading-relaxed text-muted-foreground">{EMPTY[tab]}</p>
          ) : (
            <ul className="space-y-1">
              {shown.map((b) => (
                <li key={b.id}>
                  <Link href={`/research/${b.id}${q(tab)}`} aria-current={b.id === activeId ? "page" : undefined} className={cn("block rounded-xl px-3 py-2.5 transition-colors", b.id === activeId ? "bg-violet-soft" : "hover:bg-accent")}>
                    <p className="line-clamp-3 text-[15px] font-semibold leading-snug text-ink">{b.title}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                      {b.status !== "ready" ? <span className={cn("font-semibold", b.status === "failed" ? "text-destructive" : "text-[#b4600f]")}>{b.status === "failed" ? "Failed" : b.status === "awaiting" ? "Needs your go-ahead" : "Unfinished"}</span> : <span>{b.sample ? "sample" : b.sources > 0 ? `${b.sources} sources` : "Instagram data"}</span>}
                      <span>· {when(b.createdAt)}</span>
                      {b.kinds.includes("instagram") && <Camera className="size-3.5" aria-label="Uses Instagram data" />}
                      {b.saved && <Star className="size-3.5 fill-current text-violet" aria-label="Saved" />}
                      {b.schedule && <CalendarClock className="size-3.5" aria-label="Re-runs monthly" />}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
