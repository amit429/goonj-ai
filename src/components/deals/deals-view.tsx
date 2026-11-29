"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Download, Loader2, Mic, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { applyDealProposal, createDeal, discardDealProposal, proposeDeals, undoDealProposal } from "@/actions/deals";
import { Empty } from "@/components/deals/bits";
import { Rise, SlideIn } from "@/components/motion/rise";
import { DealPanel } from "@/components/deals/deal-panel";
import { DealsArt } from "@/components/deals/deals-art";
import { DealList, PhoneTiles } from "@/components/deals/deal-list";
import { Pipeline } from "@/components/deals/pipeline";
import { type Applied, AppliedCard, type Proposal, ProposalCard } from "@/components/deals/proposal-card";
import { ContactsTab } from "@/components/deals/tabs/contacts";
import { PaymentsTab } from "@/components/deals/tabs/payments";
import { RateCardTab } from "@/components/deals/tabs/rate-card";
import { TableTab } from "@/components/deals/tabs/table";
import { Sheet } from "@/components/ui/sheet";
import { useIsPhone } from "@/hooks/use-is-phone";
import { startVoice, useRegisterVoiceTarget } from "@/components/voice/voice-target";
import { formatInrShort, parseMoneyRange } from "@/lib/deals/money";
import type { Stats } from "@/lib/deals/stats";
import { type ContactView, type DealView, isOpen, type RateItem, type RateTerms, type Step } from "@/lib/deals/types";
import { cn } from "@/lib/utils";

export type DealsTab = "pipeline" | "table" | "payments" | "contacts" | "rate";
const TABS: { id: DealsTab; label: string }[] = [{ id: "pipeline", label: "Pipeline" }, { id: "table", label: "Table" }, { id: "payments", label: "Payments" }, { id: "contacts", label: "Contacts" }, { id: "rate", label: "Rate card" }];
const YES = /^(haan|han|ha|yes|yep|ok|okay|theek hai|thik hai|sahi hai|kar do|save|apply|done|correct)\b/i;
const NO = /^(nahi|nahin|no|cancel|discard|rehne do|mat karo|galat)\b/i;

/** The voice bar for every tab except the rate card, which listens for rates instead. */
function DealsVoice({ open, busy, onSubmit }: { open: DealView | null; busy: boolean; onSubmit: (t: string) => void }) {
  useRegisterVoiceTarget({
    placeholder: open ? `Tell Goonj about ${open.brand}` : "Tell Goonj about a deal",
    typePlaceholder: "e.g. Zostel ne 45K pe haan bola, draft 16 Dec",
    suggestions: ["Zostel ne 45K pe haan bola, draft 16 Dec", "boAt ka payment aa gaya", "Kaunse payments pending hain?"],
    busy,
    busyText: "Reading what you said…",
    onSubmit,
  });
  return null;
}

/**
 * The open deal. Beside the board on very wide screens; a drawer over its right edge below
 * that, so the five columns keep the room they need to read. Below 1900px nothing opens
 * until a deal is picked.
 */
function Side({ explicit, children }: { explicit: boolean; children: React.ReactNode }) {
  return (
    <aside className={cn("min-w-0 min-[1900px]:sticky min-[1900px]:top-3 min-[1900px]:max-h-[calc(100dvh-2rem)] min-[1900px]:self-start min-[1900px]:overflow-y-auto", explicit ? "max-[1899px]:fixed max-[1899px]:bottom-24 max-[1899px]:right-3 max-[1899px]:top-[76px] max-[1899px]:z-30 max-[1899px]:w-[min(440px,calc(100vw-24px))] max-[1899px]:overflow-y-auto max-[1899px]:rounded-2xl max-[1899px]:shadow-2xl" : "max-[1899px]:hidden")}>{children}</aside>
  );
}
const SPLIT = "grid gap-4 min-[1900px]:grid-cols-[1fr_400px]";

export type DealsData = { deals: DealView[]; contacts: ContactView[]; rate: { items: RateItem[]; terms: RateTerms }; suggestions: { label: string; feeInr: number; from: number }[]; stats: Stats; creator: { name: string; handle: string }; researchAsk: string };

export function DealsView({ data, tab, selectedId, initialStage }: { data: DealsData; tab: DealsTab; selectedId: string | null; initialStage: Step | null }) {
  const router = useRouter();
  const { deals, stats } = data;
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [applied, setApplied] = useState<Applied | null>(null);
  const [answer, setAnswer] = useState<string[] | null>(null);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [searching, setSearching] = useState(false);
  const phone = useIsPhone();
  const [form, setForm] = useState({ brand: "", title: "", fee: "", scope: "" });

  const selected = deals.find((d) => d.id === selectedId) ?? (tab === "pipeline" ? [...deals].filter((d) => isOpen(d.step)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null : null);
  const explicit = !!selectedId && deals.some((d) => d.id === selectedId);
  const go = (patch: { tab?: DealsTab; deal?: string | null }) => {
    const q = new URLSearchParams();
    const t = patch.tab ?? tab;
    if (t !== "pipeline") q.set("tab", t);
    const d = patch.deal === undefined ? (explicit ? selected?.id : null) : patch.deal;
    if (d) q.set("deal", d);
    router.replace(`/deals${q.size ? `?${q}` : ""}`, { scroll: false });
  };
  useEffect(() => {
    if (!explicit) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) go({ deal: null }); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [explicit, tab]);
  useEffect(() => {
    if (!highlight.length) return;
    const t = setTimeout(() => setHighlight([]), 5000);
    return () => clearTimeout(t);
  }, [highlight]);

  const apply = async () => {
    if (!proposal) return;
    setBusy("apply");
    const r = await applyDealProposal(proposal.id);
    setBusy(null);
    if (!r.ok) return setNote({ text: r.error, bad: true });
    setProposal(null);
    setApplied({ id: r.proposalId, lines: r.lines, warnings: r.warnings });
    setHighlight(r.dealIds);
    if (r.dealIds[0] && tab === "pipeline") go({ deal: r.dealIds[0] });
  };
  const discard = async () => {
    if (proposal) await discardDealProposal(proposal.id);
    setProposal(null);
  };
  const undo = async () => {
    if (!applied) return;
    setBusy("undo");
    const r = await undoDealProposal(applied.id);
    setBusy(null);
    if (r.ok) { setApplied(null); toast.success("Undone: everything is back as it was"); } else setNote({ text: r.error, bad: true });
  };

  const speak = async (text: string) => {
    const t = text.trim();
    if (proposal && t.split(/\s+/).length <= 4) {
      if (YES.test(t)) return void apply();
      if (NO.test(t)) return void discard();
    }
    setBusy("voice");
    setApplied(null); setAnswer(null); setNote(null);
    const r = await proposeDeals(text, explicit ? (selected?.id ?? null) : null);
    setBusy(null);
    if (!r.ok) return setNote({ text: r.error, bad: true });
    const res = r.result;
    if (res.kind === "proposal") setProposal({ id: res.id, lines: res.lines, clarify: res.clarify, said: text });
    else if (res.kind === "answer") setAnswer(res.lines);
    else setNote({ text: res.text });
  };

  const addDeal = async () => {
    const fee = form.fee.trim() ? parseMoneyRange(form.fee) : null;
    setBusy("add");
    const r = await createDeal({ brand: form.brand, title: form.title, feeInr: fee?.low ?? null, feeMaxInr: fee?.high ?? null, scope: form.scope });
    setBusy(null);
    if (!r.ok) return void toast.error(r.error);
    setAdding(false);
    setForm({ brand: "", title: "", fee: "", scope: "" });
    setHighlight([r.id]);
    go({ tab: "pipeline", deal: r.id });
  };

  const kpis = useMemo(() => [
    { label: "Open pipeline", value: formatInrShort(stats.openPipeline.inr), sub: `${stats.openPipeline.count} deal${stats.openPipeline.count === 1 ? "" : "s"}` },
    { label: "Confirmed this month", value: formatInrShort(stats.confirmedThisMonth.inr), sub: `${stats.confirmedThisMonth.count} deal${stats.confirmedThisMonth.count === 1 ? "" : "s"}` },
    { label: "Awaiting payment", value: formatInrShort(stats.awaiting.inr), sub: `${stats.awaiting.count} payment${stats.awaiting.count === 1 ? "" : "s"}` },
    { label: "Win rate", value: stats.winRate.pct != null ? `${stats.winRate.pct}%` : "—", sub: stats.winRate.pct != null ? "last 90 days" : "no deals decided yet" },
  ], [stats]);

  const panel = selected && tab !== "rate" && tab !== "contacts" ? <SlideIn key={selected.id}><DealPanel deal={selected} onClose={() => go({ deal: null })} /></SlideIn> : null;

  return (
    <div className="mx-auto max-w-[2000px] pb-36 lg:pb-56">
      {tab !== "rate" && <DealsVoice open={explicit ? selected : null} busy={busy === "voice"} onSubmit={(t) => void speak(t)} />}
      {/* Phone header: the title, search and add. Voice is the big mic button. */}
      <header className="flex items-center gap-3 pt-1 lg:hidden">
        <h1 className="flex-1 text-[30px] font-bold leading-tight tracking-tight text-ink">Brand deals</h1>
        {tab === "pipeline" && deals.length > 0 && <button onClick={() => setSearching((v) => !v)} aria-label="Search deals" aria-pressed={searching} className="grid size-12 place-items-center rounded-2xl border border-border bg-white shadow-sm"><Search className="size-5" /></button>}
        <button onClick={() => setAdding(true)} aria-label="Add a deal by hand" className="grid size-12 place-items-center rounded-2xl bg-ink text-white shadow-sm active:scale-95"><Plus className="size-5" /></button>
      </header>
      <header className="hidden flex-wrap items-start justify-between gap-3 pt-1 lg:flex">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Brand deals</h1>
          <p className="text-sm text-muted-foreground">Say what happened with a brand. Goonj files it, dates it and reminds you.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setAdding(true)} className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-white px-4 text-sm font-medium hover:bg-accent"><Plus className="size-4" />Add by hand</button>
          <a href="/api/deals/export" className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-white px-4 text-sm font-medium hover:bg-accent"><Download className="size-4" />Export</a>
          <button onClick={() => startVoice()} className="inline-flex h-10 items-center gap-2 rounded-lg bg-ink px-4 text-sm font-semibold text-white hover:bg-ink/90"><Mic className="size-4 text-lime" />Add deal by voice</button>
        </div>
      </header>

      <nav role="tablist" aria-label="Brand deals sections" className="mt-3 flex gap-6 overflow-x-auto border-b border-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TABS.map((t) => (
          <Link key={t.id} href={`/deals${t.id === "pipeline" ? "" : `?tab=${t.id}`}${explicit && selected && t.id !== "rate" && t.id !== "contacts" ? `${t.id === "pipeline" ? "?" : "&"}deal=${selected.id}` : ""}`} replace scroll={false} role="tab" aria-selected={tab === t.id} className={cn("-mb-px shrink-0 border-b-2 px-1 pb-2.5 pt-1 text-sm font-semibold transition-colors", t.id === "table" && "max-lg:hidden", tab === t.id ? "border-ink text-ink" : "border-transparent text-muted-foreground hover:text-ink")}>
            {t.label}{tab === t.id && <span className="sr-only"> (selected)</span>}
          </Link>
        ))}
      </nav>

      {(tab === "pipeline" || tab === "table") && deals.length > 0 && <div className="mt-4 lg:hidden"><PhoneTiles stats={stats} deals={deals} /></div>}
      <div className={cn("mt-4 hidden grid-cols-2 gap-3 lg:grid lg:grid-cols-4", (tab === "payments" || tab === "contacts" || tab === "rate") && "lg:hidden")}>
        {kpis.map((k, i) => (
          <Rise key={k.label} index={i} className="surface px-5 py-3.5"><p className="text-sm text-muted-foreground">{k.label}</p><p className="mt-0.5 text-[28px] font-bold leading-tight tabular-nums text-ink">{k.value}</p><p className="text-sm text-muted-foreground">{k.sub}</p></Rise>
        ))}
      </div>

      <div className={cn("mt-4 space-y-3", explicit && "max-[1899px]:min-[1100px]:pr-[452px]")}>
        {proposal && <ProposalCard proposal={proposal} busy={busy === "apply"} onApply={() => void apply()} onDiscard={() => void discard()} />}
        {applied && <AppliedCard applied={applied} busy={busy === "undo"} onUndo={() => void undo()} onDismiss={() => setApplied(null)} />}
        {answer && (
          <section role="status" aria-live="polite" className="rounded-2xl bg-ink p-4 text-white"><div className="flex items-start gap-3"><ul className="flex-1 space-y-1 text-[15px]">{answer.map((l, i) => <li key={i}>{l}</li>)}</ul><button aria-label="Dismiss" onClick={() => setAnswer(null)} className="text-white/60 hover:text-white"><X className="size-4" /></button></div></section>
        )}
        {(note || busy === "voice") && (
          <p role="status" aria-live="polite" className={cn("flex items-start gap-2 rounded-xl px-4 py-3 text-sm", note?.bad ? "bg-destructive-soft text-destructive" : "bg-ink text-white")}>
            {busy === "voice" ? <><Loader2 className="mt-0.5 size-4 animate-spin" />Reading what you said…</> : <><span className="flex-1">{note!.text}</span><button aria-label="Dismiss" onClick={() => setNote(null)}><X className="size-4 opacity-70" /></button></>}
          </p>
        )}
      </div>

      <div className="mt-4">
        {tab === "pipeline" && (
          deals.length === 0 ? (
            <div className="surface"><Empty art={<DealsArt />} title="Tell Goonj about your deals" body="Talk about everything: what's confirmed, what's in talks, who still owes you money. Goonj sorts it into a pipeline you can check at a glance." >
              <p className="mt-4 text-sm font-medium text-ink">Try saying:</p>
              <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground"><li>“boAt ne 60K offer kiya, 1 reel 2 stories”</li><li>“Zostel ne 45K pe haan bola, draft 16 Dec”</li><li>“Skybags ka payment aa gaya”</li></ul>
            </Empty></div>
          ) : (
            <>
              <div className="lg:hidden"><DealList deals={deals} selectedId={explicit ? selected?.id ?? null : null} highlight={highlight} searching={searching} onCloseSearch={() => setSearching(false)} onSelect={(id) => go({ deal: id })} /></div>
              <div className={cn(SPLIT, "hidden lg:grid")}>
                <div className="min-w-0"><Pipeline deals={deals} stats={stats} selectedId={selected?.id ?? null} highlight={highlight} onSelect={(id) => go({ deal: id })} /></div>
                {!phone && <Side explicit={explicit}>{panel ?? <div className="surface p-6 text-center text-sm text-muted-foreground">Pick a deal to see its details, or say its name.</div>}</Side>}
              </div>
            </>
          )
        )}
        {tab === "table" && (
          <>
          <div className="lg:hidden"><DealList deals={deals} selectedId={explicit ? selected?.id ?? null : null} highlight={highlight} searching={searching} onCloseSearch={() => setSearching(false)} onSelect={(id) => go({ deal: id })} /></div>
          <div className={cn(SPLIT, "hidden lg:grid")}><div className="min-w-0"><TableTab deals={deals} selectedId={selected?.id ?? null} initialStage={initialStage} onSelect={(id) => go({ deal: id })} /></div>{panel && !phone && <Side explicit={explicit}>{panel}</Side>}</div>
          </>
        )}
        {tab === "payments" && (
          <div className={SPLIT}><div className="min-w-0"><PaymentsTab deals={deals} onOpen={(id) => go({ tab: "pipeline", deal: id })} /></div>{panel && !phone && <Side explicit={explicit}>{panel}</Side>}</div>
        )}
        {tab === "contacts" && <ContactsTab contacts={data.contacts} />}
        {tab === "rate" && <RateCardTab items={data.rate.items} terms={data.rate.terms} suggestions={data.suggestions} researchAsk={data.researchAsk} handle={data.creator.handle} />}
      </div>

      <Sheet open={adding} onClose={() => setAdding(false)} label="Add a deal" className="pb-[max(1rem,env(safe-area-inset-bottom))]">
        <form onSubmit={(e) => { e.preventDefault(); void addDeal(); }} className="space-y-3 overflow-y-auto px-5 pb-2 pt-4">
          <h2 className="text-xl font-bold text-ink">Add a deal</h2>
          {([["brand", "Brand", "e.g. boAt"], ["title", "Deal name (optional)", "e.g. Airdopes travel edit"], ["fee", "Fee (optional)", "e.g. 60K or 40-45K"], ["scope", "Scope (optional)", "e.g. 1 reel + 2 stories"]] as const).map(([k, label, ph]) => (
            <label key={k} className="block text-sm"><span className="mb-1 block text-muted-foreground">{label}</span><input autoFocus={k === "brand"} aria-label={label} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} placeholder={ph} className="h-12 w-full rounded-xl border border-border px-3.5 text-[16px] outline-none focus:border-ink" /></label>
          ))}
          <div className="flex justify-end gap-2 pt-1"><button type="button" onClick={() => setAdding(false)} className="px-3 text-sm text-muted-foreground">Cancel</button><button type="submit" disabled={!form.brand.trim() || busy === "add"} className="rounded-xl bg-ink px-6 py-3 text-sm font-semibold text-white disabled:opacity-40">{busy === "add" ? "Adding…" : "Add deal"}</button></div>
        </form>
      </Sheet>

      {/* On a phone an opened deal slides up over the list. */}
      <Sheet open={phone && explicit && !!panel} onClose={() => go({ deal: null })} label="Deal" tall>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-6 pt-2">{panel}</div>
      </Sheet>
    </div>
  );
}
