import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BalanceTile } from "@/components/diagnostics/balance-tile";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { requireUser } from "@/server/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Diagnostics" };

const RANGES = { "1h": 3600_000, "24h": 86_400_000, "7d": 7 * 86_400_000 } as const;
type Range = keyof typeof RANGES;
const when = (d: Date) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", second: "2-digit", timeZone: "Asia/Kolkata" }).format(d);

const PILL: Record<string, string> = { ok: "bg-lime-soft text-[#3f5a00]", cache: "bg-sky-soft text-sky", error: "bg-destructive-soft text-destructive" };
const PROVIDER: Record<string, string> = { hikerapi: "HikerAPI", gemini: "Gemini" };

/** A link that keeps the other filters and changes one. */
const href = (cur: Record<string, string | undefined>, change: Record<string, string | undefined>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...cur, ...change })) if (v) q.set(k, v);
  return `/diagnostics${q.size ? `?${q}` : ""}`;
};

type Filters = Record<string, string | undefined>;
function Chip({ cur, label, change, on }: { cur: Filters; label: string; change: Filters; on: boolean }) {
  return (
    <Link href={href(cur, change)} aria-pressed={on} className={cn("rounded-full border px-3 py-1 text-sm font-medium", on ? "border-ink bg-ink text-white" : "border-border bg-white text-ink hover:bg-accent")}>{label}</Link>
  );
}

const sinceFor = (range: Range) => new Date(Date.now() - RANGES[range]);

export default async function DiagnosticsPage({ searchParams }: PageProps<"/diagnostics">) {
  if (!env.DIAGNOSTICS_ENABLED) notFound(); // a developer tool: not on the live site
  const user = await requireUser();
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const range = (one("range") && one("range")! in RANGES ? one("range") : "24h") as Range;
  const provider = one("provider") === "hikerapi" || one("provider") === "gemini" ? one("provider") : undefined;
  const outcome = ["ok", "cache", "error"].includes(one("outcome") ?? "") ? one("outcome") : undefined;
  const report = /^[0-9a-f-]{36}$/i.test(one("report") ?? "") ? one("report") : undefined;
  const cur = { range: range === "24h" ? undefined : range, provider, outcome, report };

  const since = sinceFor(range);
  const base = { userId: user.id, at: { gte: since } };
  const [rows, all] = await Promise.all([
    db.apiCall.findMany({ where: { ...base, ...(provider && { provider }), ...(outcome && { outcome }), ...(report && { reportId: report }) }, orderBy: { at: "desc" }, take: 100 }),
    db.apiCall.groupBy({ by: ["provider", "outcome"], where: base, _count: true, _avg: { ms: true } }),
  ]);
  const n = (p: string, o?: string) => all.filter((g) => g.provider === p && (!o || g.outcome === o)).reduce((s, g) => s + g._count, 0);
  const failures = all.filter((g) => g.outcome === "error").reduce((s, g) => s + g._count, 0);
  const total = all.reduce((s, g) => s + g._count, 0);
  const hikerLive = n("hikerapi", "ok");
  const hikerCached = n("hikerapi", "cache");
  const geminiAvg = all.filter((g) => g.provider === "gemini" && g.outcome === "ok")[0]?._avg.ms;

  return (
    <div className="mx-auto max-w-[1400px] pb-24">
      <header className="pb-5 pt-1">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Diagnostics</h1>
        <p className="text-sm text-muted-foreground">Every call Goonj makes to HikerAPI and Gemini for you: what was asked, what came back, how long it took. Prompts and Instagram content are never stored. Kept 14 days.</p>
      </header>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        {[
          ["Calls", String(total), `in the last ${range}`],
          ["Failures", String(failures), failures ? "see the red rows" : "none"],
          ["HikerAPI requests used", String(hikerLive), `${hikerCached} answered from the cache`],
          ["Gemini calls", String(n("gemini")), geminiAvg ? `about ${(geminiAvg / 1000).toFixed(1)}s each` : undefined],
        ].map(([k, v, sub]) => (
          <div key={k} className="rounded-xl bg-white px-4 py-3 ring-1 ring-border"><p className="text-xs text-muted-foreground">{k}</p><p className={cn("mt-0.5 text-xl font-bold tabular-nums text-ink", k === "Failures" && failures > 0 && "text-destructive")}>{v}</p>{sub && <p className="text-xs text-muted-foreground">{sub}</p>}</div>
        ))}
        <BalanceTile />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2" aria-label="Filters">
        {(Object.keys(RANGES) as Range[]).map((r) => <Chip cur={cur} key={r} label={`Last ${r}`} change={{ range: r === "24h" ? undefined : r }} on={range === r} />)}
        <span className="mx-1 h-5 w-px bg-border" />
        <Chip cur={cur} label="All services" change={{ provider: undefined }} on={!provider} />
        <Chip cur={cur} label="HikerAPI" change={{ provider: "hikerapi" }} on={provider === "hikerapi"} />
        <Chip cur={cur} label="Gemini" change={{ provider: "gemini" }} on={provider === "gemini"} />
        <span className="mx-1 h-5 w-px bg-border" />
        <Chip cur={cur} label="Any result" change={{ outcome: undefined }} on={!outcome} />
        <Chip cur={cur} label="Failures" change={{ outcome: "error" }} on={outcome === "error"} />
        <Chip cur={cur} label="From cache" change={{ outcome: "cache" }} on={outcome === "cache"} />
        {report && <Chip cur={cur} label="This report only ✕" change={{ report: undefined }} on />}
      </div>

      <section className="surface mt-4 overflow-hidden" aria-label="Calls">
        {rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">No calls match. With sample data, Goonj makes none; live HikerAPI and Gemini calls show up here as they happen.</p>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((r) => {
              const p = (r.params ?? {}) as Record<string, unknown>;
              const key = Object.entries(p).filter(([k]) => !["promptChars", "mediaKB", "mediaType", "promptTokens", "outputTokens", "thinkingTokens"].includes(k)).slice(0, 3).map(([k, v]) => `${k}=${String(v).slice(0, 24)}`).join("  ");
              return (
                <li key={r.id}>
                  <details className="group">
                    <summary className="grid cursor-pointer grid-cols-[88px_1fr_auto] items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm hover:bg-accent/50 md:grid-cols-[150px_90px_1fr_130px_70px_150px]">
                      <span className="text-xs text-muted-foreground md:text-sm">{when(r.at)}</span>
                      <span className="hidden font-medium text-ink md:block">{PROVIDER[r.provider] ?? r.provider}</span>
                      <span className="min-w-0 truncate"><span className="font-mono text-[13px] text-ink">{r.name}</span> <span className="text-xs text-muted-foreground">{key}</span></span>
                      <span className="justify-self-end md:justify-self-start"><span className={cn("rounded-md px-2 py-0.5 text-xs font-semibold", PILL[r.outcome])}>{r.outcome === "error" ? `Failed${r.status ? ` ${r.status}` : ""}` : r.outcome === "cache" ? "Cache" : `OK${r.status ? ` ${r.status}` : ""}`}</span></span>
                      <span className="hidden text-right tabular-nums text-muted-foreground md:block">{r.ms ? `${r.ms >= 1000 ? (r.ms / 1000).toFixed(1) + "s" : r.ms + "ms"}` : "—"}</span>
                      <span className="hidden truncate text-xs text-muted-foreground md:block">{r.reportId ? <Link href={r.stage?.startsWith("research/") ? `/research/${r.reportId}` : `/link-lab/${r.reportId}`} className="font-medium text-violet hover:underline">{r.stage?.startsWith("research/") ? "research" : "report"} · {r.stage?.replace("research/", "") ?? "—"}</Link> : "—"}</span>
                    </summary>
                    <div className="space-y-2 bg-muted/40 px-4 py-3 text-sm">
                      {r.detail && <p><span className="font-semibold text-ink">{r.provider === "hikerapi" ? "HikerAPI said" : "Error"}:</span> <span className="break-words font-mono text-[13px] text-ink">{r.detail}</span></p>}
                      {r.errorCode && <p className="text-muted-foreground">Kind: <span className="font-mono">{r.errorCode}</span>{r.attempt > 0 ? ` · retry ${r.attempt}` : ""}</p>}
                      <p className="text-muted-foreground">Asked: <span className="break-all font-mono text-[13px] text-ink">{JSON.stringify(p)}</span></p>
                      <p className="text-xs text-muted-foreground">{r.bytes ? `${(r.bytes / 1024).toFixed(1)} KB reply · ` : ""}{r.ms}ms{r.reportId ? ` · ` : ""}{r.reportId && <Link href={href(cur, { report: r.reportId })} className="font-semibold text-violet hover:underline">all calls for this report</Link>}</p>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
        {rows.length === 100 && <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">Showing the latest 100. Narrow the filters to see older ones.</p>}
      </section>
    </div>
  );
}
