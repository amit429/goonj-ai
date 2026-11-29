"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Clock, Info, Loader2, Radar } from "lucide-react";
import { decideAction } from "@/actions/ask";
import { PostTile } from "@/components/onboarding/post-tile";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useIsPhone } from "@/hooks/use-is-phone";
import type { Block } from "@/lib/ask/blocks";
import { formatCompact } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Angles } from "./angles";
import { DumpReview } from "./dump-review";

function Headline({ text, highlight }: { text: string; highlight?: string }) {
  const at = highlight ? text.indexOf(highlight) : -1;
  return (
    <h3 className="text-2xl font-bold leading-snug tracking-tight text-ink">
      {at < 0 || !highlight ? text : (
        <>
          {text.slice(0, at)}
          <mark className="rounded bg-lime-soft px-1 text-ink">{highlight}</mark>
          {text.slice(at + highlight.length)}
        </>
      )}
    </h3>
  );
}

function ConfirmCard({ block }: { block: Extract<Block, { type: "confirm" }> }) {
  const router = useRouter();
  const [status, setStatus] = useState(block.status);
  const [pending, start] = useTransition();
  const phone = useIsPhone();
  const [sheetOpen, setSheetOpen] = useState(true);
  const decide = (d: "yes" | "no") =>
    start(async () => {
      const r = await decideAction(block.actionId, d);
      setStatus(r.ok ? d : "expired");
      router.refresh(); // the outcome is saved in the thread and shows up below
    });
  // On a phone the question slides up from the bottom, as in the design; the card stays in the thread.
  const asSheet = phone && status === "pending" && sheetOpen;
  return (
    <>
    <Sheet open={asSheet} onClose={() => setSheetOpen(false)} label={block.title} className="pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="px-5 pb-2 pt-4">
        <div className="flex items-start gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-sky-soft text-sky"><Radar className="size-6" /></span>
          <div className="min-w-0"><h2 className="text-xl font-bold leading-tight text-ink">Keep tracking this?</h2><p className="mt-1 text-[15px] text-muted-foreground">Nothing is saved until you say yes.</p></div>
        </div>
        <p className="mt-4 rounded-2xl bg-muted/70 p-4 text-[16px] leading-relaxed text-ink">{block.summary}</p>
        <div className="mt-4 grid grid-cols-[1fr_2fr] gap-3">
          <button onClick={() => decide("no")} disabled={pending} className="h-14 rounded-2xl border border-border bg-white text-[16px] font-bold text-ink disabled:opacity-50">Discard</button>
          <button onClick={() => decide("yes")} disabled={pending} className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-ink text-[16px] font-bold text-white disabled:opacity-50">{pending && <Loader2 className="size-4 animate-spin" />}{block.yesLabel ?? "Yes, track it"}</button>
        </div>
        <p className="mt-3 pb-1 text-center text-sm text-muted-foreground">Or say &ldquo;haan&rdquo; or &ldquo;nahi&rdquo;</p>
      </div>
    </Sheet>
    <div className="rounded-2xl border-2 border-ink bg-white p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Confirm · 1 change</p>
      <p className="mt-2 text-lg font-bold text-ink">{block.title}</p>
      {!asSheet && <p className="mt-1 text-[15px] text-ink/80">{block.summary}</p>}
      {status === "pending" && asSheet ? (
        <p className="mt-3 text-sm text-muted-foreground">Waiting for your yes…</p>
      ) : status === "pending" ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button onClick={() => decide("yes")} disabled={pending}>{pending && <Loader2 className="animate-spin" />}{block.yesLabel ?? "Yes, track it"}</Button>
          <Button variant="ghost" onClick={() => decide("no")} disabled={pending}>Discard</Button>
          <span className="ml-auto text-sm text-muted-foreground">or just say &ldquo;haan&rdquo;</span>
        </div>
      ) : (
        <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-ink/70">
          {status === "yes" ? <><Check className="size-4 text-success" /> Saved</> : status === "no" ? "Discarded" : status === "replaced" ? "Replaced by a newer confirmation" : "Expired"}
        </p>
      )}
    </div>
    </>
  );
}

export function BlockView({ block, onAsk, messageId = null }: { block: Block; onAsk: (q: string) => void; messageId?: string | null }) {
  switch (block.type) {
    case "dump": return <DumpReview block={block} messageId={messageId} />;
    case "angles": return <Angles items={block.items} messageId={messageId} />;
    case "facts":
      return (
        <div className="grid gap-3 sm:grid-cols-3">
          {block.items.map((f) => (
            <div key={f.label} className="rounded-xl bg-muted/60 p-4">
              <p className="text-xs text-muted-foreground">{f.label}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{f.value}</p>
              <p className="text-xs text-muted-foreground">{f.sub}</p>
            </div>
          ))}
        </div>
      );
    case "understood":
      return (
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <span className="mr-1 text-xs font-medium text-muted-foreground">Understood as</span>
          {block.chips.length === 0 ? <span className="rounded-full bg-violet-soft px-2.5 py-1 text-xs font-semibold text-violet">{block.intent}</span> :
            block.chips.map((c, i) => (
              <span key={c} className={cn("rounded-full px-2.5 py-1 text-xs font-medium", i === 0 ? "bg-violet-soft font-semibold text-violet" : "bg-muted text-ink/80")}>{c}</span>
            ))}
        </div>
      );
    case "headline": return <Headline text={block.text} highlight={block.highlight} />;
    case "text": return <p className="text-[15px] leading-relaxed text-ink">{block.text}</p>;
    case "table":
      return (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[320px] text-left text-sm">
            <thead className="bg-muted/60 text-xs text-muted-foreground">
              <tr>{block.columns.map((c) => <th key={c} className="px-3 py-2 font-medium">{c}</th>)}</tr>
            </thead>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i} className={cn("border-t border-border", i === block.highlightRow && "bg-lime-soft/60 font-semibold")}>
                  {row.map((cell, j) => <td key={j} className="px-3 py-2.5 tabular-nums">{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "chart": {
      const max = Math.max(...block.bars.map((b) => b.value), 1);
      return (
        <div className="space-y-2.5 rounded-xl border border-border p-4" role="img" aria-label="Comparison chart; the table has the same numbers">
          {block.bars.map((b) => (
            <div key={b.label}>
              <div className="flex justify-between text-sm"><span className="text-ink">{b.label}</span><span className="font-semibold tabular-nums text-ink">{b.display}</span></div>
              <div className="mt-1 h-2.5 rounded-full bg-muted"><div className={cn("h-full rounded-full", b.highlight ? "bg-violet" : "bg-violet/35")} style={{ width: `${Math.max(4, (b.value / max) * 100)}%` }} /></div>
            </div>
          ))}
        </div>
      );
    }
    case "reasons":
      return (
        <ol className="space-y-3">
          {block.items.map((r, i) => (
            <li key={r.title} className="flex gap-3 rounded-xl bg-muted/60 p-4">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-white">{i + 1}</span>
              <div><p className="font-semibold text-ink">{r.title}</p><p className="mt-1 text-sm leading-relaxed text-ink/80">{r.detail}</p></div>
            </li>
          ))}
        </ol>
      );
    case "posts":
      return (
        <div>
          <p className="mb-2 text-sm font-semibold text-ink">{block.title}</p>
          <ul className="grid grid-cols-4 gap-2 sm:grid-cols-8">
            {block.items.map((p, i) => (
              <li key={p.id}>
                <a href={p.permalink} target="_blank" rel="noreferrer" title={p.title}>
                  <PostTile index={i} thumbnailUrl={p.thumbnailUrl} className="aspect-[3/4]">
                    <span className="absolute bottom-1 left-1 rounded bg-black/55 px-1 text-[11px] font-bold text-white">{formatCompact(p.views)}</span>
                  </PostTile>
                </a>
              </li>
            ))}
          </ul>
        </div>
      );
    case "note": return <p className="flex gap-2 text-sm leading-relaxed text-ink/70"><Info className="mt-0.5 size-4 shrink-0" />{block.text}</p>;
    case "followups":
      return (
        <div className="flex flex-wrap gap-2">
          {block.items.map((q) => (
            <button key={q} type="button" onClick={() => onAsk(q)} className="rounded-full border border-border bg-white px-3.5 py-1.5 text-sm text-ink hover:bg-accent">{q}</button>
          ))}
        </div>
      );
    case "confirm": return <ConfirmCard block={block} />;
    case "notice":
      return (
        <div className={cn("flex gap-3 rounded-xl p-4", block.tone === "soon" ? "bg-orange-soft" : block.tone === "success" ? "bg-success-soft" : "bg-muted")}>
          {block.tone === "soon" ? <Clock className="mt-0.5 size-5 text-[#b4600f]" /> : block.tone === "success" ? <Check className="mt-0.5 size-5 text-success" /> : <Info className="mt-0.5 size-5" />}
          <div><p className="font-semibold text-ink">{block.title}</p><p className="mt-0.5 text-sm text-ink/80">{block.text}</p>{block.action && <Link href={block.action.href} className="mt-2 inline-block rounded-lg bg-ink px-3.5 py-1.5 text-sm font-semibold text-white">{block.action.label}</Link>}</div>
        </div>
      );
  }
}
