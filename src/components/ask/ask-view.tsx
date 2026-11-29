"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Loader2, MoreHorizontal, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { proposeSaveAngles } from "@/actions/ask";
import { Sheet } from "@/components/ui/sheet";
import type { AnswerSources, Block, UserMeta } from "@/lib/ask/blocks";
import { highlight } from "@/lib/voice/pickups";
import { cn } from "@/lib/utils";
import { useAsk } from "./ask-provider";
import { BlockView } from "./blocks";
import { BrainstormArt, DumpArt, QuestionsArt } from "./tab-art";

export type ThreadKind = "ask" | "brainstorm" | "dump";
export type ThreadItem = { id: string; title: string; kind: ThreadKind; summary: string | null; updatedAt: string };
export type MessageItem = { id: string; role: "user" | "goonj"; text: string; blocks: Block[]; meta: Record<string, unknown> };
export type Using = { pillars: string[]; niches: string[]; facts: { label: string; value: string }[]; pastDumps: string[] };

/** Everything that changes with the tab: colour, words, picture and examples. */
const TAB_CONTENT: Record<ThreadKind, {
  label: string; active: string; soft: string; title: string; subtitle: string; verb: string;
  Art: () => React.JSX.Element; steps: string[]; examples: string[];
}> = {
  ask: {
    label: "Questions", active: "bg-violet text-white", soft: "bg-violet-soft text-violet",
    title: "Ask your page anything", subtitle: "Questions about your own posts, answered with the numbers and the posts behind them.",
    verb: "Ask", Art: QuestionsArt, steps: ["Ask with your own conditions", "Get the answer, table and posts", "Track it every week"],
    examples: ["October ke reels jo raat 8 baje ke baad post hue, baaki se compare karo", "Meri last reel kyun nahi chali?", "Carousels vs reels, last 60 days"],
  },
  dump: {
    label: "Brain dumps", active: "bg-lime text-ink", soft: "bg-lime-soft text-[#3f5a00]",
    title: "Dump it all out loud", subtitle: "Ramble for a few minutes. Goonj sorts it into ideas, plans, to-dos and open questions — you save only what you tick.",
    verb: "Dump", Art: DumpArt, steps: ["Talk, no structure needed", "Review the sorted sheet", "Save what you tick, after one yes"],
    examples: [
      "Random thoughts for December: Goa series under 5K, Zostel ko reply karna hai, aur check karna hai ki travel creators kya rate lete hain.",
      "Okay random thoughts. Har Monday Wednesday Friday ek reel post karunga, hostel food ka part 2 banana hai, aur carousel ka idea bhi hai.",
    ],
  },
  brainstorm: {
    label: "Brainstorms", active: "bg-orange text-ink", soft: "bg-orange-soft text-[#b4600f]",
    title: "Think it through with Goonj", subtitle: "Say a half-formed idea. Goonj asks one question at a time, offers angles, and pushes back with your own numbers.",
    verb: "Brainstorm", Art: BrainstormArt, steps: ["Share the idea as it is", "Answer one question at a time", "Keep the angles you like"],
    examples: ["Soch raha hoon travel ke saath thoda finance content bhi try karun", "Should I start a weekly series on hostel food?"],
  },
};
const TABS = (Object.keys(TAB_CONTENT) as ThreadKind[]).map((id) => ({ id, ...TAB_CONTENT[id] }));
const KIND_BADGE: Record<ThreadKind, { label: string; cls: string }> = {
  ask: { label: "Analytics", cls: "bg-violet-soft text-violet" },
  dump: { label: "Brain dump", cls: "bg-lime-soft text-[#3f5a00]" },
  brainstorm: { label: "Brainstorm", cls: "bg-orange-soft text-[#b4600f]" },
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
    <section className="surface p-5 lg:sticky lg:top-28">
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
      <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-ink">{mode === "raw" && raw ? raw : highlight(text).map((p, i) => (p.hot ? <mark key={i} className="rounded bg-lime-soft px-0.5 text-ink">{p.text}</mark> : <span key={i}>{p.text}</span>))}</p>
    </section>
  );
}

const PHONE_TITLE: Record<ThreadKind, string> = { ask: "Ask", dump: "Brain dump", brainstorm: "Brainstorm" };

function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 2 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
}

/** The phone's list of past threads, since the laptop's side list does not fit. */
function PhoneThreads({ tab, threads, onAsk }: { tab: ThreadKind; threads: ThreadItem[]; onAsk: (q: string) => void }) {
  return (
    <div className="mb-1 space-y-5 lg:hidden">
      <section aria-label="Recent">
        <h2 className="mb-2.5 text-[15px] font-semibold text-ink/80">Recent</h2>
        <ul className="space-y-2.5">
          {threads.slice(0, 20).map((t) => (
            <li key={t.id}>
              <Link href={`/ask/${t.id}`} className="block rounded-2xl border border-border bg-white p-4 transition-colors active:bg-accent/60">
                <p className="line-clamp-2 text-[16px] font-semibold leading-snug text-ink">{t.title}</p>
                <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                  <span className={cn("rounded-md px-1.5 py-0.5 text-xs font-semibold", KIND_BADGE[t.kind].cls)}>{KIND_BADGE[t.kind].label}</span>
                  <span className="min-w-0 flex-1 truncate">{t.summary}</span>
                  <span className="shrink-0" suppressHydrationWarning>{ago(t.updatedAt)}</span>
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Try asking">
        <h2 className="mb-2.5 text-[15px] font-semibold text-ink/80">{tab === "ask" ? "Try asking" : tab === "dump" ? "Try dumping" : "Try brainstorming"}</h2>
        <div className="flex flex-col gap-2">
          {TAB_CONTENT[tab].examples.map((q) => <button key={q} onClick={() => onAsk(q)} className="rounded-2xl bg-white px-4 py-3 text-left text-[15px] text-ink ring-1 ring-border active:bg-accent/60">{q.length > 90 ? `${q.slice(0, 88)}…` : q}</button>)}
        </div>
      </section>
    </div>
  );
}

export function AskView({
  threads, activeId, kind, tab, messages, using,
}: { threads: ThreadItem[]; activeId: string | null; kind: ThreadKind | null; tab: ThreadKind; messages: MessageItem[]; using: Using | null }) {
  const router = useRouter();
  const { live, send, clearLive } = useAsk();
  const [query, setQuery] = useState("");
  const [saving, startSaving] = useTransition();
  const [more, setMore] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (live?.messageId && messages.some((m) => m.id === live.messageId)) clearLive();
  }, [live, messages, clearLive]);
  // On a landing page (no thread open), a finished turn belongs to a thread you have left.
  useEffect(() => {
    if (!activeId && live && (live.messageId || live.error)) clearLive();
  }, [activeId, live, clearLive]);
  useEffect(() => {
    // Follow a conversation as it grows; a landing page with only a list stays at the top.
    if (messages.length === 0 && !live) return;
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, live]);

  const liveHere = live && (!live.threadId || live.threadId === activeId || !activeId);
  const askHere = (q: string) => send(q, { via: "typed" }, activeId ?? undefined);
  const shown = messages;
  // The thread's real type drives the layout; the tab only supplies defaults (examples, empty state).
  const threadKind: ThreadKind | null = kind ?? (liveHere && live?.blocks[0]?.type === "dump" ? "dump" : liveHere && live?.blocks.some((b) => b.type === "angles" || b.type === "facts") ? "brainstorm" : null);
  const effectiveKind: ThreadKind = threadKind ?? tab;
  const filtered = threads.filter((t) => t.kind === tab && t.title.toLowerCase().includes(query.toLowerCase()));

  const firstUser = shown.find((m) => m.role === "user");
  const dumpLayout = threadKind === "dump";
  const brainstormLayout = threadKind === "brainstorm";
  const lastSources = [...shown].reverse().map((m) => (m.meta as { sources?: AnswerSources }).sources).find(Boolean);
  const panel = (liveHere && live?.sources) || lastSources || null;
  const angles = shown.flatMap((m) => m.blocks.flatMap((b) => (b.type === "angles" ? b.items : [])));
  // "Kept" = chosen and not yet turned into ideas; that is what the button acts on.
  const kept = angles.filter((a) => a.status === "kept");
  const savedAngles = angles.filter((a) => a.status === "saved");
  const backKind: ThreadKind = threadKind ?? "ask";
  const backHref = backKind === "ask" ? "/ask" : `/ask?tab=${backKind}`;

  const dumpBlock = shown.flatMap((m) => m.blocks).find((b) => b.type === "dump");
  const dumpItems = dumpBlock && dumpBlock.type === "dump" ? dumpBlock.ideas.length + dumpBlock.plans.length + dumpBlock.todos.length + dumpBlock.questions.length + dumpBlock.research.length : 0;
  const spoken = (firstUser?.meta as UserMeta | undefined)?.durationS;
  const dumpSubtitle = [spoken ? `${Math.floor(spoken / 60)}:${String(Math.round(spoken % 60)).padStart(2, "0")}` : null, "cleaned up", `${dumpItems} item${dumpItems === 1 ? "" : "s"} found`].filter(Boolean).join(" · ");

  const turnIntoIdeas = () =>
    startSaving(async () => {
      if (!activeId) return;
      const r = await proposeSaveAngles(activeId);
      if (!r.ok) toast.error(r.error ?? "Keep at least one angle first.");
      else router.refresh();
    });

  const ideasButton = (
    <button
      onClick={turnIntoIdeas}
      disabled={saving || kept.length === 0}
      title={kept.length === 0 ? "Keep an angle first" : undefined}
      className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-35"
    >
      {saving ? "Preparing…" : kept.length ? `Turn into ideas (${kept.length})` : "Turn into ideas"}
    </button>
  );

  const conversation = (
    <section className="min-w-0 space-y-4 pb-40 lg:pb-56">
      {messages.length === 0 && !live && (
        <div key={tab} className={cn("surface animate-in fade-in slide-in-from-bottom-2 p-6 text-center duration-300 lg:p-8", !activeId && filtered.length > 0 && "max-lg:hidden")}>
          <div className="flex justify-center">{(() => { const Art = TAB_CONTENT[tab].Art; return <Art />; })()}</div>
          <span className={cn("mt-4 inline-block rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide", TAB_CONTENT[tab].soft)}>{TAB_CONTENT[tab].label}</span>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-ink">{TAB_CONTENT[tab].title}</h2>
          <p className="mx-auto mt-2 max-w-md text-muted-foreground">{TAB_CONTENT[tab].subtitle}</p>
          <ol className="mx-auto mt-5 grid max-w-xl gap-2 text-left sm:grid-cols-3">
            {TAB_CONTENT[tab].steps.map((step, i) => (
              <li key={step} className="flex items-start gap-2 rounded-xl bg-muted/70 p-3 text-sm text-ink">
                <span className={cn("grid size-5 shrink-0 place-items-center rounded-full text-xs font-bold", TAB_CONTENT[tab].active)}>{i + 1}</span>{step}
              </li>
            ))}
          </ol>
          <p className="mt-6 text-sm font-medium text-ink"><span className="hidden lg:inline">Hold <kbd className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">Space</kbd> and say it, or try one:</span><span className="lg:hidden">Tap the mic and say it, or try one:</span></p>
          <div className="mt-3 flex flex-col items-center gap-2">
            {TAB_CONTENT[tab].examples.map((q) => (
              <button key={q} onClick={() => send(q, { via: "typed" }, "")} className="max-w-xl rounded-2xl border border-border bg-white px-4 py-2 text-left text-sm text-ink hover:bg-accent">
                {q.length > 110 ? `${q.slice(0, 108)}…` : q}
              </button>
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
      {brainstormLayout && activeId && kept.length > 0 && (
        <div className="surface flex flex-wrap items-center gap-3 p-4">
          <p className="text-[15px] text-ink"><b>{kept.length} angle{kept.length === 1 ? "" : "s"} kept</b> <span className="text-muted-foreground">· ready to become ideas</span></p>
          <div className="ml-auto">{ideasButton}</div>
        </div>
      )}
      <div ref={endRef} />
    </section>
  );

  // Fixed header: the page name and its actions stay put while the page scrolls.
  const header = (
    <header className="sticky top-0 z-30 -mx-2 bg-background/95 px-2 pb-3 pt-2 backdrop-blur">
      {activeId && (
        <div className="flex items-center gap-3 lg:hidden">
          <Link href={backHref} aria-label={`Back to ${TAB_CONTENT[backKind].label}`} className="grid size-11 shrink-0 place-items-center rounded-2xl border border-border bg-white"><ArrowLeft className="size-5" /></Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[20px] font-bold leading-tight text-ink">{PHONE_TITLE[backKind]}</p>
            {dumpLayout && <p className="truncate text-sm text-muted-foreground">{dumpSubtitle}</p>}
          </div>
          <button onClick={() => setMore(true)} aria-label="More" className="grid size-11 shrink-0 place-items-center rounded-2xl border border-border bg-white"><MoreHorizontal className="size-5" /></button>
        </div>
      )}
      <div className={cn("flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-6", activeId && "max-lg:hidden")}>
        <div className="min-w-0 flex-1">
          {activeId ? (
            <>
              <Link href={backHref} className="inline-flex items-center gap-1 text-sm font-semibold text-violet hover:underline">
                <ArrowLeft className="size-4" /> {TAB_CONTENT[backKind].label}
              </Link>
              <h1 className="mt-0.5 max-w-3xl truncate text-2xl font-bold tracking-tight text-ink">{threads.find((t) => t.id === activeId)?.title ?? "Ask"}</h1>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-bold tracking-tight text-ink">Ask</h1>
              <p className="hidden text-sm text-muted-foreground sm:block">{TAB_CONTENT[tab].subtitle}</p>
            </>
          )}
        </div>
        {activeId && dumpLayout ? (
          <span className="rounded-full bg-lime-soft px-3 py-1.5 text-sm font-semibold text-[#3f5a00]">
            {shown.flatMap((m) => m.blocks).filter((b) => b.type === "dump").reduce((n, b) => n + (b.type === "dump" ? b.ideas.length + b.plans.length + b.todos.length + b.questions.length + b.research.length : 0), 0)} items found
          </span>
        ) : activeId && brainstormLayout ? (
          <div className="flex items-center gap-2">
            <button onClick={() => askHere("Summarise this thread")} className="rounded-xl border border-border bg-white px-4 py-2 text-sm font-medium hover:bg-accent">Summarise thread</button>
            {ideasButton}
          </div>
        ) : !activeId ? (
          <nav role="tablist" aria-label="Thread type" className="inline-flex shrink-0 gap-1 self-start md:self-auto rounded-2xl bg-white p-1 ring-1 ring-border">
            {TABS.map((t) => (
              <Link
                key={t.id}
                href={t.id === "ask" ? "/ask" : `/ask?tab=${t.id}`}
                role="tab"
                aria-selected={tab === t.id}
                className={cn("rounded-xl px-4 py-2 text-sm font-semibold transition-all", tab === t.id ? `${t.active} shadow-sm` : "text-muted-foreground hover:bg-accent hover:text-ink")}
              >
                {t.label}
                {tab === t.id && <span className="sr-only"> (selected)</span>}
              </Link>
            ))}
          </nav>
        ) : null}
      </div>
    </header>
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
      {!activeId && filtered.length > 0 && <PhoneThreads tab={tab} threads={filtered} onAsk={(q) => send(q, { via: "typed" }, "")} />}
      <div className={cn("grid grid-cols-1 gap-4", brainstormLayout ? "lg:grid-cols-[minmax(0,1fr)_300px]" : "lg:grid-cols-[260px_minmax(0,1fr)_260px]")}>
        {!brainstormLayout && (
          <aside className="hidden lg:block">
            <div className="surface p-3">
              <label className="flex h-10 items-center gap-2 rounded-xl border border-border px-3">
                <Search className="size-4 text-muted-foreground" />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search threads" aria-label="Search threads" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
              </label>
              <Link href={tab === "ask" ? "/ask" : `/ask?tab=${tab}`} className="mt-2 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-violet hover:bg-accent"><Plus className="size-4" /> New {TAB_CONTENT[tab].verb.toLowerCase()}</Link>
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
                {filtered.length === 0 && <li className="px-3 py-4 text-sm text-muted-foreground">{`No ${TABS.find((x) => x.id === tab)?.label.toLowerCase()} yet.`}</li>}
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
                {kept.length + savedAngles.length ? (
                  <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-ink">
                    {[...savedAngles, ...kept].map((k) => (
                      <li key={k.id}>{k.title}{k.status === "saved" && <span className="ml-1.5 inline-flex items-center gap-0.5 text-xs font-semibold text-success"><Check className="size-3" />saved</span>}</li>
                    ))}
                  </ol>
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
              <h3 className="font-semibold text-ink">{effectiveKind === "ask" ? "Try asking" : effectiveKind === "dump" ? "Try dumping" : "Try brainstorming"}</h3>
              <ul className="mt-3 space-y-2">
                {TAB_CONTENT[effectiveKind].examples.map((q) => (
                  <li key={q}><button onClick={() => send(q, { via: "typed" }, activeId ?? undefined)} className="w-full rounded-xl bg-muted px-3 py-2.5 text-left text-sm text-ink hover:bg-accent">&ldquo;{q.length > 80 ? `${q.slice(0, 78)}…` : q}&rdquo;</button></li>
                ))}
              </ul>
            </div>
            </>
          )}
        </aside>
      </div>
      <Sheet open={more} onClose={() => setMore(false)} label="More" className="pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="space-y-1 px-3 pb-2 pt-3">
          <Link href={backHref} onClick={() => setMore(false)} className="flex h-12 items-center rounded-xl px-3 text-[16px] text-ink active:bg-accent">All {TAB_CONTENT[backKind].label.toLowerCase()}</Link>
          {!dumpLayout && <button onClick={() => { setMore(false); askHere("Summarise this thread"); }} className="flex h-12 w-full items-center rounded-xl px-3 text-left text-[16px] text-ink active:bg-accent">Summarise this thread</button>}
          {brainstormLayout && <button onClick={() => { setMore(false); turnIntoIdeas(); }} disabled={kept.length === 0 || saving} className="flex h-12 w-full items-center rounded-xl px-3 text-left text-[16px] text-ink active:bg-accent disabled:opacity-40">{kept.length ? `Turn into ideas (${kept.length})` : "Keep an angle to turn it into ideas"}</button>}
        </div>
      </Sheet>
    </div>
  );
}
