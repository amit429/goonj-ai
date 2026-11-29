"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Copy, Plus, Search, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { saveRateCard } from "@/actions/deals";
import { useRegisterVoiceTarget } from "@/components/voice/voice-target";
import { formatInr, parseMoney } from "@/lib/deals/money";
import { applyRateSpeech, parseRateSpeech } from "@/lib/deals/ratespeech";
import { withAddOn } from "@/lib/deals/rates";
import type { RateItem, RateTerms } from "@/lib/deals/types";

type Suggestion = { label: string; feeInr: number; from: number };
const SPOKEN = ["1 reel ka 40K, story 8K", "Usage rights 20% extra", "1 reel + 2 stories 50K"];

export function RateCardTab({ items: saved, terms: savedTerms, suggestions, researchAsk, handle }: { items: RateItem[]; terms: RateTerms; suggestions: Suggestion[]; researchAsk: string; handle: string }) {
  const [items, setItems] = useState<RateItem[]>(saved);
  const [terms, setTerms] = useState<RateTerms>(savedTerms);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const [heard, setHeard] = useState<string | null>(null);

  const change = (fn: () => void) => { fn(); setDirty(true); };
  const set = (id: string, patch: Partial<RateItem>) => change(() => setItems((l) => l.map((r) => (r.id === id ? { ...r, ...patch } : r))));

  useRegisterVoiceTarget({
    placeholder: "Say your rates",
    typePlaceholder: "e.g. 1 reel ka 40K, story 8K, usage rights 20% extra",
    suggestions: SPOKEN,
    busy: false,
    busyText: "",
    onSubmit: (text) => {
      const s = parseRateSpeech(text);
      if (s.items.length === 0 && s.usagePct == null && s.exclusivityPct == null) return void setHeard("I didn't hear a rate. Try “1 reel ka 40K, story 8K”.");
      change(() => { setItems((l) => applyRateSpeech(l, s)); setTerms((t) => ({ ...t, ...(s.usagePct != null && { usagePct: s.usagePct }), ...(s.exclusivityPct != null && { exclusivityPct: s.exclusivityPct }) })); });
      setHeard(`Heard: ${[...s.items.map((i) => `${i.label} ${formatInr(i.feeInr)}`), s.usagePct != null ? `usage +${s.usagePct}%` : null, s.exclusivityPct != null ? `exclusivity +${s.exclusivityPct}%` : null].filter(Boolean).join(" · ")}. Check it, then Save.`);
    },
  });

  const text = useMemo(() => [`${handle} · rate card`, ...items.filter((r) => r.feeInr).map((r) => `${r.label}: ${formatInr(r.feeInr)}${r.note ? ` (${r.note})` : ""}`), terms.usagePct != null ? `Usage rights: +${terms.usagePct}% of the fee` : null, terms.exclusivityPct != null ? `Exclusivity: +${terms.exclusivityPct}% of the fee` : null, terms.validUntil ? `Valid until ${terms.validUntil}` : null, terms.notes || null].filter(Boolean).join("\n"), [items, terms, handle]);
  const save = () => start(async () => {
    const r = await saveRateCard(items.filter((i) => i.label.trim()), terms);
    if (r.ok) { setDirty(false); toast.success("Rate card saved"); } else toast.error(r.error);
  });

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
      <div className="min-w-0 space-y-4">
        <section className="surface p-5" aria-label="Rates">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold text-ink">Your rates</h2><p className="text-sm text-muted-foreground"><span className="hidden lg:inline">Hold <kbd className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">Space</kbd> and say them, or type here.</span><span className="lg:hidden">Tap the mic and say them, or type here.</span></p></div>
          {heard && <p role="status" className="mt-3 rounded-xl bg-ink px-4 py-2.5 text-sm text-white">{heard}</p>}
          <ul className="mt-4 space-y-2">
            {items.map((r) => (
              <li key={r.id} className="group grid grid-cols-[minmax(0,1fr)_120px] items-center gap-2 sm:grid-cols-[1.2fr_150px_1fr_32px]">
                <input aria-label="Deliverable" value={r.label} onChange={(e) => set(r.id, { label: e.target.value })} className="h-11 min-w-0 rounded-lg border border-border px-3 font-medium outline-none focus:border-ink" />
                <input aria-label={`Fee for ${r.label}`} inputMode="numeric" value={r.feeInr ? r.feeInr.toLocaleString("en-IN") : ""} onChange={(e) => set(r.id, { feeInr: parseMoney(e.target.value.replace(/,/g, "")) ?? (e.target.value.trim() ? r.feeInr : null) })} placeholder="₹ fee" className="h-11 min-w-0 rounded-lg border border-border px-3 text-right tabular-nums outline-none focus:border-ink" />
                <input aria-label={`Note for ${r.label}`} value={r.note} onChange={(e) => set(r.id, { note: e.target.value })} placeholder="Note (optional)" className="col-span-2 h-11 min-w-0 rounded-lg border border-border px-3 text-sm outline-none focus:border-ink sm:col-span-1" />
                <button aria-label={`Remove ${r.label}`} onClick={() => change(() => setItems((l) => l.filter((x) => x.id !== r.id)))} className="hidden size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-destructive sm:grid"><Trash2 className="size-4" /></button>
              </li>
            ))}
          </ul>
          <button onClick={() => change(() => setItems((l) => [...l, { id: `n${Date.now().toString(36)}`, label: "", feeInr: null, note: "" }]))} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-violet hover:underline"><Plus className="size-4" />Add a rate</button>
        </section>

        <section className="surface p-5" aria-label="Add-ons and terms">
          <h2 className="font-semibold text-ink">Add-ons and terms</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {([["usagePct", "Usage rights, % extra"], ["exclusivityPct", "Exclusivity, % extra"]] as const).map(([k, label]) => (
              <label key={k} className="text-sm"><span className="mb-1 block text-muted-foreground">{label}</span><input aria-label={label} inputMode="decimal" value={terms[k] ?? ""} onChange={(e) => change(() => setTerms((t) => ({ ...t, [k]: e.target.value.trim() === "" ? null : Math.min(500, Math.max(0, Number(e.target.value) || 0)) })))} placeholder="e.g. 20" className="h-10 w-full rounded-lg border border-border px-3 outline-none focus:border-ink" /></label>
            ))}
            <label className="text-sm"><span className="mb-1 block text-muted-foreground">Valid until</span><input type="date" aria-label="Valid until" value={terms.validUntil ?? ""} onChange={(e) => change(() => setTerms((t) => ({ ...t, validUntil: e.target.value || null })))} className="h-10 w-full rounded-lg border border-border px-3 outline-none focus:border-ink" /></label>
          </div>
          <label className="mt-3 block text-sm"><span className="mb-1 block text-muted-foreground">Notes for brands</span><textarea aria-label="Notes for brands" value={terms.notes} onChange={(e) => change(() => setTerms((t) => ({ ...t, notes: e.target.value })))} rows={2} placeholder="e.g. 50% advance, balance within 30 days of going live" className="w-full resize-none rounded-lg border border-border px-3 py-2 outline-none focus:border-ink" /></label>
        </section>

        <div className="flex flex-wrap items-center gap-2">
          <button onClick={save} disabled={!dirty || pending} className="rounded-xl bg-ink px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-40">{pending ? "Saving…" : dirty ? "Save rate card" : "Saved"}</button>
          <button onClick={() => { void navigator.clipboard?.writeText(text); toast.success("Rate card copied"); }} className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-accent"><Copy className="size-4" />Copy to send</button>
          {dirty && <span className="text-sm text-[#b4600f]">Unsaved changes</span>}
        </div>
      </div>

      <aside className="space-y-4">
        <section className="surface p-5" aria-label="From your deals">
          <h2 className="flex items-center gap-2 font-semibold text-ink"><Sparkles className="size-4 text-violet" />From your own deals</h2>
          {suggestions.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Once you have agreed deals for a single reel or story, what you actually got is suggested here.</p> : (
            <ul className="mt-3 space-y-2">{suggestions.map((s) => <li key={s.label} className="flex items-center gap-3 text-sm"><span className="flex-1 text-ink">{s.label}: <span className="font-semibold">{formatInr(s.feeInr)}</span> <span className="text-muted-foreground">from {s.from} deal{s.from === 1 ? "" : "s"}</span></span><button onClick={() => change(() => setItems((l) => applyRateSpeech(l, { items: [{ label: s.label, feeInr: s.feeInr }], usagePct: null, exclusivityPct: null })))} className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold hover:bg-accent">Use</button></li>)}</ul>
          )}
        </section>
        <section className="surface p-5" aria-label="Market rates">
          <h2 className="flex items-center gap-2 font-semibold text-ink"><Search className="size-4 text-violet" />What the market pays</h2>
          <p className="mt-2 text-sm text-muted-foreground">Published rate guides for a creator your size, with sources, from Web research.</p>
          <Link href={`/research?ask=${encodeURIComponent(researchAsk)}`} className="mt-3 inline-block rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white">Research market rates</Link>
        </section>
        {items.some((r) => r.feeInr) && (terms.usagePct != null || terms.exclusivityPct != null) && (
          <section className="surface p-5" aria-label="With add-ons">
            <h2 className="font-semibold text-ink">With add-ons</h2>
            <table className="mt-2 w-full text-sm"><tbody>
              {items.filter((r) => r.feeInr).map((r) => (
                <tr key={r.id} className="border-t border-border first:border-t-0"><td className="py-1.5 text-ink">{r.label}</td><td className="text-right tabular-nums text-muted-foreground">{terms.usagePct != null && <>with usage {formatInr(withAddOn(r.feeInr!, terms.usagePct))}</>}</td></tr>
              ))}
            </tbody></table>
          </section>
        )}
      </aside>
    </div>
  );
}
