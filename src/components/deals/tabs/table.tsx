"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { BrandAvatar, Empty } from "@/components/deals/bits";
import { DealsArt } from "@/components/deals/deals-art";
import { cardNote, feeText } from "@/lib/deals/display";
import { fmtDay, formatInr } from "@/lib/deals/money";
import { type DealView, STEPS, STEP_LABELS, type Step } from "@/lib/deals/types";
import { cn } from "@/lib/utils";

type SortKey = "brand" | "step" | "fee" | "updated";
const PILL: Record<Step, string> = { lead: "bg-muted text-ink", talks: "bg-orange-soft text-[#b4600f]", confirmed: "bg-violet-soft text-violet", draft: "bg-violet-soft text-violet", live: "bg-sky-soft text-sky", paid: "bg-lime-soft text-[#3f5a00]", lost: "bg-destructive-soft text-destructive" };

export function TableTab({ deals, selectedId, initialStage, onSelect }: { deals: DealView[]; selectedId: string | null; initialStage: Step | null; onSelect: (id: string) => void }) {
  const [stage, setStage] = useState<Step | null>(initialStage);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "updated", dir: -1 });

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = deals.filter((d) => (!stage || d.step === stage) && (!needle || `${d.brand} ${d.title} ${d.scope} ${d.contact?.name ?? ""}`.toLowerCase().includes(needle)));
    const val = (d: DealView) => (sort.key === "brand" ? d.brand.toLowerCase() : sort.key === "step" ? STEPS.indexOf(d.step) : sort.key === "fee" ? d.feeInr ?? -1 : d.updatedAt);
    return [...list].sort((a, b) => (val(a) < val(b) ? -1 : val(a) > val(b) ? 1 : 0) * sort.dir);
  }, [deals, stage, q, sort]);

  const head = (key: SortKey, label: string, right = false) => (
    <th scope="col" aria-sort={sort.key === key ? (sort.dir === 1 ? "ascending" : "descending") : "none"} className={cn("px-3 py-2.5 font-medium", right && "text-right")}>
      <button onClick={() => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : key === "brand" ? 1 : -1 }))} className="inline-flex items-center gap-1 hover:text-ink">{label}{sort.key === key && (sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}</button>
    </th>
  );

  if (deals.length === 0) return <div className="surface"><Empty art={<DealsArt />} title="No deals yet" body="Say what happened with a brand and it appears here, filed and dated." /></div>;
  return (
    <section className="surface overflow-hidden" aria-label="All deals">
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search deals" placeholder="Search brand, scope, contact…" className="h-9 w-full rounded-lg border border-border bg-white pl-9 pr-3 text-sm outline-none focus:border-ink" /></div>
        <div role="group" aria-label="Filter by stage" className="flex flex-wrap gap-1.5">
          <button onClick={() => setStage(null)} aria-pressed={!stage} className={cn("rounded-full border px-3 py-1 text-sm font-medium", !stage ? "border-ink bg-ink text-white" : "border-border bg-white hover:bg-accent")}>All {deals.length}</button>
          {STEPS.filter((s) => deals.some((d) => d.step === s)).map((s) => <button key={s} onClick={() => setStage(stage === s ? null : s)} aria-pressed={stage === s} className={cn("rounded-full border px-3 py-1 text-sm font-medium", stage === s ? "border-ink bg-ink text-white" : "border-border bg-white hover:bg-accent")}>{STEP_LABELS[s]} {deals.filter((d) => d.step === s).length}</button>)}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="bg-muted/60 text-xs text-muted-foreground"><tr>{head("brand", "Brand")}{head("step", "Stage")}<th scope="col" className="px-3 py-2.5 font-medium">Scope</th>{head("fee", "Fee", true)}<th scope="col" className="px-3 py-2.5 font-medium">Next</th><th scope="col" className="px-3 py-2.5 text-right font-medium">Payments</th>{head("updated", "Updated", true)}</tr></thead>
          <tbody>
            {rows.map((d) => {
              const paid = d.payments.filter((p) => p.status === "received").reduce((s, p) => s + p.amountInr, 0);
              const due = d.payments.filter((p) => p.status !== "received").reduce((s, p) => s + p.amountInr, 0);
              const note = cardNote(d);
              return (
                <tr key={d.id} onClick={() => onSelect(d.id)} aria-selected={d.id === selectedId} className={cn("cursor-pointer border-t border-border hover:bg-accent/50", d.id === selectedId && "bg-violet-soft/50")}>
                  <td className="px-3 py-2.5"><div className="flex items-center gap-2.5"><BrandAvatar brand={d.brand} className="size-7 text-[11px]" /><div className="min-w-0"><p className="truncate font-semibold text-ink">{d.brand}</p>{d.title && <p className="truncate text-xs text-muted-foreground">{d.title}</p>}</div></div></td>
                  <td className="px-3"><span className={cn("rounded-md px-2 py-0.5 text-xs font-semibold", PILL[d.step])}>{STEP_LABELS[d.step]}</span></td>
                  <td className="max-w-[220px] truncate px-3 text-muted-foreground">{d.scope || "—"}</td>
                  <td className="px-3 text-right font-semibold tabular-nums text-ink">{feeText(d)}</td>
                  <td className="px-3 text-muted-foreground">{note.text || "—"}</td>
                  <td className="px-3 text-right tabular-nums">{paid > 0 && <span className="text-[#2f7d32]">{formatInr(paid)} in</span>}{paid > 0 && due > 0 && " · "}{due > 0 && <span className="text-[#b4600f]">{formatInr(due)} due</span>}{paid === 0 && due === 0 && <span className="text-muted-foreground">—</span>}</td>
                  <td className="px-3 text-right text-muted-foreground">{fmtDay(d.updatedAt.slice(0, 10))}</td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={7} className="px-3 py-10 text-center text-muted-foreground">No deals match. <button onClick={() => { setQ(""); setStage(null); }} className="font-medium text-violet hover:underline">Clear filters</button></td></tr>}
          </tbody>
        </table>
      </div>
      <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">{rows.length} of {deals.length} deals · <Link href="/api/deals/export" className="font-medium text-violet hover:underline">Download everything as a spreadsheet</Link></p>
    </section>
  );
}
