"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { proposeSaveAngles } from "@/actions/ask";
import type { AnswerSources, Block, UserMeta } from "@/lib/ask/blocks";
import { cn } from "@/lib/utils";
import { useAsk } from "./ask-provider";
import { BlockView } from "./blocks";

export type ThreadKind = "ask" | "brainstorm" | "dump";
export type ThreadItem = { id: string; title: string; kind: ThreadKind; summary: string | null; updatedAt: string };
export type MessageItem = { id: string; role: "user" | "goonj"; text: string; blocks: Block[]; meta: Record<string, unknown> };
export type Using = { pillars: string[]; niches: string[]; facts: { label: string; value: string }[]; pastDumps: string[] };

const TABS: { id: "all" | ThreadKind; label: string }[] = [
  { id: "all", label: "All" },
  { id: "ask", label: "Questions" },
  { id: "dump", label: "Brain dumps" },
  { id: "brainstorm", label: "Brainstorms" },
];
const KIND_BADGE: Record<ThreadKind, { label: string; cls: string }> = {
  ask: { label: "Analytics", cls: "bg-violet-soft text-violet" },
  dump: { label: "Brain dump", cls: "bg-lime-soft text-[#3f5a00]" },
  brainstorm: { label: "Brainstorm", cls: "bg-[#fde4ec] text-[#b4235b]" },
};
const TRY_ASKING: Record<ThreadKind, string[]> = {
  ask: ["Weekend vs weekday reels, last 2 months", "Mere top 10 reels jinme trending audio tha", "Kaunsa hook type sabse accha chala?"],
  dump: ["Okay random thoughts for December content…", "Agle mahine budget travel pe focus karna hai, Goa under 5K series, aur brand deals bhi chahiye…"],
  brainstorm: ["Soch raha hoon travel ke saath thoda finance content bhi try karun", "Should I start a weekly series on hostel food?"],
};

function UserBubble({ text, meta }: { text: string; meta: Partial<UserMeta> }) {
  const parts = [
    meta.via === "voice" ? "Voice" : "Typed",
    meta.durationS ? `0:${String(Math.round(meta.durationS)).padStart(2, "0")}` : null,
    meta.language,
    meta.fillersRemoved ? `${meta.fillersRemoved} filler${meta.fillersRemoved === 1 ? "" : "s"} removed` : null,
  ].filter(Boolean);
  return (
    <div className="ml-auto max-w-[85%] rounded-2xl bg-ink px-4 py-3 text-white">
      <p className="text-[15px] leading-relaxed">{text}</p>
      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-white/60"><span className="size-1.5 rounded-full bg-white/50" />{parts.join(" · ")}</p>
    </div>
  );
}

function AnswerCard({ blocks, onAsk, messageId, bare }: { blocks: Block[]; onAsk: (q: string) => void; messageId: string | null; bare?: boolean }) {
  const content = blocks.map((b, i) => <BlockView key={i} block={b} onAsk={onAsk} messageId={messageId} />);
  // Review sheets bring their own cards.
  return bare || blocks[0]?.type === "dump" ? <div className="space-y-4">{content}</div> : <div className="surface space-y-4 p-5">{content}</div>;
}

function WhatYouSaid({ text, raw }: { text: string; raw?: string }) {
  const [mode, setMode] = useState<"clean" | "raw">("clean");
  return (
    <section className="surface p-5 lg:sticky lg:top-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-ink">What you said</h3>
        {raw && (
          <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs font-medium">
            {(["clean", "raw"] as const).map((m) => (
              <button key={m} onClick={() => setMode(m)} className={cn("rounded-md px-2.5 py-1 capitalize", mode === m ? "bg-white shadow-sm" : "text-muted-foreground")}>{m}</button>
            ))}
          </div>
        )}
      </div>
      <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-ink">{mode === "raw" && raw ? raw : text}</p>
    </section>
  );
}

export function AskView({
  threads, activeId, kind, messages, using,
}: { threads: ThreadItem[]; activeId: string | null; kind: ThreadKind | null; messages: MessageItem[]; using: Using | null }) {
  const router = useRouter();
  const { live, send, clearLive } = useAsk();
  const [tab, setTab] = useState<"all" | ThreadKind>("all");
  const [query, setQuery] = useState("");
  const [saving, startSaving] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (live?.messageId && messages.some((m) => m.id === live.messageId)) clearLive();
  }, [live, messages, clearLive]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, live?.blocks.length]);

  const liveHere = live && (!live.threadId || live.threadId === activeId || !activeId);
  const askHere = (q: string) => send(q, { via: "typed" }, activeId ?? undefined);
  const shown = messages;
  const effectiveKind: ThreadKind = kind ?? (liveHere && live?.blocks[0]?.type === "dump" ? "dump" : liveHere && live?.blocks.some((b) => b.type === "angles" || b.type === "facts") ? "brainstorm" : "ask");
  const filtered = threads.filter((t) => (tab === "all" || t.kind === tab) && t.title.toLowerCase().includes(query.toLowerCase()));

  const firstUser = shown.find((m) => m.role === "user");
  const dumpLayout = effectiveKind === "dump";
  const brainstormLayout = effectiveKind === "brainstorm";
  const lastSources = [...shown].reverse().map((m) => (m.meta as { sources?: AnswerSources }).sources).find(Boolean);
  const panel = (liveHere && live?.sources) || lastSources || null;
  const kept = shown.flatMap((m) => m.blocks.flatMap((b) => (b.type === "angles" ? b.items : []))).filter((a) => a.status === "kept");

  const turnIntoIdeas = () =>
    startSaving(async () => {
      if (!activeId) return;
      const r = await proposeSaveAngles(activeId);
      if (!r.ok) toast.error(r.error ?? "Keep at least one angle first.");
      else router.refresh();
    });

  const conversation = (
    <section className="min-w-0 space-y-4 pb-56">
      {messages.length === 0 && !live && (
        <div className="surface p-8 text-center">
          <h2 className="text-xl font-bold text-ink">Ask, dump or brainstorm</h2>
          <p className="mt-2 text-muted-foreground">Hold Space or tap the mic. Try one of these:</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {["October ke reels jo raat 8 baje ke baad post hue, baaki se compare karo", "Okay random thoughts for December content, Goa series, budget travel, brand deals bhi chahiye aur rates check karne hain, and a reel on hostel food", "Soch raha hoon travel ke saath thoda finance content bhi try karun"].map((q) => (
              <button key={q} onClick={() => send(q, { via: "typed" }, "")} className="max-w-sm rounded-full border border-border bg-white px-3.5 py-1.5 text-left text-sm hover:bg-accent">{q.length > 70 ? `${q.slice(0, 68)}…` : q}</button>
            ))}
          </div>
        </div>
      )}
      {shown.map((m) => {
        if (m.role === "user") {
          if (dumpLayout && m.id === firstUser?.id) return null;
          return <UserBubble key={m.id} text={m.text} meta={m.meta as UserMeta} />;
        }
        return <AnswerCard key={m.id} blocks={m.blocks} messageId={m.id} onAsk={askHere} />;
      })}
      {liveHere && live && (
        <>
          {!(dumpLayout && !shown.length) && <UserBubble text={live.text} meta={live.meta} />}
          {live.blocks.length > 0 && <AnswerCard blocks={live.blocks} messageId={live.messageId} onAsk={(q) => send(q, { via: "typed" }, live.threadId ?? undefined)} />}
          {live.status && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />{live.status}…</p>}
          {live.error && <p role="alert" className="rounded-xl bg-destructive-soft px-4 py-3 text-sm text-destructive">{live.error}</p>}
        </>
      )}
      <div ref={endRef} />
    </section>
  );

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        {activeId && kind && kind !== "ask" ? (
          <>
            <p className="text-sm text-muted-foreground"><Link href="/ask" className="text-violet hover:underline">Ask</Link> / {kind === "dump" ? "Brain dumps" : "Brainstorms"}</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">{threads.find((t) => t.id === activeId)?.title ?? "Ask"}</h1>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-bold tracking-tight text-ink">Ask</h1>
            <p className="text-muted-foreground">Questions, brain dumps and brainstorms — all in one inbox.</p>
          </>
        )}
      </div>
      {dumpLayout && activeId ? (
        <span className="rounded-full bg-lime-soft px-3 py-1.5 text-sm font-semibold text-[#3f5a00]">
          {shown.flatMap((m) => m.blocks).filter((b) => b.type === "dump").reduce((n, b) => n + (b.type === "dump" ? b.ideas.length + b.plans.length + b.todos.length + b.questions.length + b.research.length : 0), 0)} items found
        </span>
      ) : brainstormLayout && activeId ? (
        <div className="flex items-center gap-2">
          <button onClick={() => askHere("Summarise this thread")} className="rounded-xl border border-border bg-white px-4 py-2 text-sm font-medium hover:bg-accent">Summarise thread</button>
          <button onClick={turnIntoIdeas} disabled={saving || kept.length === 0} className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
            {saving ? "…" : `Turn into ideas${kept.length ? ` (${kept.length})` : ""}`}
          </button>
        </div>
      ) : (
        <div role="tablist" aria-label="Thread type" className="inline-flex rounded-xl bg-white p-1 ring-1 ring-border">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cn("rounded-lg px-3.5 py-1.5 text-sm font-medium", tab === t.id ? "bg-muted text-ink" : "text-muted-foreground hover:text-ink")}>{t.label}</button>
          ))}
        </div>
      )}
    </div>
  );

  if (dumpLayout) {
    return (
      <div className="space-y-4">
        {header}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
          <aside>{(firstUser || (liveHere && live)) && <WhatYouSaid text={firstUser?.text ?? live?.text ?? ""} raw={(firstUser?.meta as UserMeta | undefined)?.raw ?? live?.meta.raw} />}</aside>
          {conversation}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {header}
      <div className={cn("grid grid-cols-1 gap-4", brainstormLayout ? "lg:grid-cols-[minmax(0,1fr)_300px]" : "lg:grid-cols-[260px_minmax(0,1fr)_260px]")}>
        {!brainstormLayout && (
          <aside className="hidden lg:block">
            <div className="surface p-3">
              <label className="flex h-10 items-center gap-2 rounded-xl border border-border px-3">
                <Search className="size-4 text-muted-foreground" />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search threads" aria-label="Search threads" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
              </label>
              <Link href="/ask" className="mt-2 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-violet hover:bg-accent"><Plus className="size-4" /> New thread</Link>
              <ul className="mt-1 space-y-1">
                {filtered.map((t) => (
                  <li key={t.id}>
                    <Link href={`/ask/${t.id}`} className={cn("block rounded-xl px-3 py-2.5", t.id === activeId ? "bg-violet-soft" : "hover:bg-accent")}>
                      <p className="truncate text-sm font-semibold text-ink">{t.title}</p>
                      <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                        <span className={cn("rounded-md px-1.5 py-0.5 font-semibold", KIND_BADGE[t.kind].cls)}>{KIND_BADGE[t.kind].label}</span>
                        <span className="truncate">{t.summary}</span>
                      </p>
                    </Link>
                  </li>
                ))}
                {filtered.length === 0 && <li className="px-3 py-4 text-sm text-muted-foreground">{tab === "all" ? "No threads yet. Ask something!" : `No ${TABS.find((x) => x.id === tab)?.label.toLowerCase()} yet.`}</li>}
              </ul>
            </div>
          </aside>
        )}
        {conversation}
        <aside className="hidden space-y-4 lg:block">
          {brainstormLayout ? (
            <>
              <div className="surface p-4 text-sm">
                <h3 className="font-semibold text-ink">What Goonj is using</h3>
                <dl className="mt-3 space-y-2.5">
                  {using?.pillars.length ? <div><dt className="text-muted-foreground">Pillars</dt><dd className="text-ink">{using.pillars.slice(0, 3).join(", ")}</dd></div> : null}
                  {using?.niches.length ? <div><dt className="text-muted-foreground">Niches</dt><dd className="text-ink">{using.niches.join(", ")}</dd></div> : null}
                  {using?.facts.map((f) => <div key={f.label}><dt className="text-muted-foreground">{f.label}</dt><dd className="font-medium text-ink">{f.value}</dd></div>)}
                  {using?.pastDumps.length ? <div><dt className="text-muted-foreground">Past dumps</dt><dd className="text-ink">{using.pastDumps.join(", ")}</dd></div> : null}
                </dl>
              </div>
              <div className="surface p-4 text-sm">
                <h3 className="font-semibold text-ink">Kept so far</h3>
                {kept.length ? (
                  <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-ink">{kept.map((k) => <li key={k.id}>{k.title}</li>)}</ol>
                ) : (
                  <p className="mt-2 leading-relaxed text-muted-foreground">Keep an angle and it lands here. “Turn into ideas” sends these to the Ideas board.</p>
                )}
              </div>
            </>
          ) : (
            <>
            {panel && (
              <div className="surface p-4 text-sm">
                <h3 className="font-semibold text-ink">In this answer</h3>
                <dl className="mt-3 space-y-2">
                  <div className="flex gap-3"><dt className="w-14 shrink-0 text-muted-foreground">Source</dt><dd className="text-ink">{panel.source}</dd></div>
                  {panel.posts && <div className="flex gap-3"><dt className="w-14 shrink-0 text-muted-foreground">Posts</dt><dd className="text-ink">{panel.posts}</dd></div>}
                  {panel.synced && <div className="flex gap-3"><dt className="w-14 shrink-0 text-muted-foreground">Synced</dt><dd className="text-ink">{panel.synced}</dd></div>}
                  {panel.missing.map((m) => <div key={m} className="flex gap-3"><dt className="w-14 shrink-0 text-muted-foreground">Missing</dt><dd className="text-ink">{m}</dd></div>)}
                </dl>
              </div>
            )}
            <div className="surface p-4">
              <h3 className="font-semibold text-ink">Try asking</h3>
              <ul className="mt-3 space-y-2">
                {TRY_ASKING[effectiveKind].map((q) => (
                  <li key={q}><button onClick={() => send(q, { via: "typed" }, activeId ?? undefined)} className="w-full rounded-xl bg-muted px-3 py-2.5 text-left text-sm text-ink hover:bg-accent">&ldquo;{q.length > 80 ? `${q.slice(0, 78)}…` : q}&rdquo;</button></li>
                ))}
              </ul>
            </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
