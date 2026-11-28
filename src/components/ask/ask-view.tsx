"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Search } from "lucide-react";
import type { AnswerSources, Block, UserMeta } from "@/lib/ask/blocks";
import { cn } from "@/lib/utils";
import { useAsk } from "./ask-provider";
import { BlockView } from "./blocks";

export type ThreadItem = { id: string; title: string; kind: string; summary: string | null; updatedAt: string };
export type MessageItem = { id: string; role: "user" | "goonj"; text: string; blocks: Block[]; meta: Record<string, unknown> };

const TRY_ASKING = [
  "Weekend vs weekday reels, last 2 months",
  "Mere top 10 reels jinme trending audio tha",
  "Kaunsa hook type sabse accha chala?",
];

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

function AnswerCard({ blocks, onAsk }: { blocks: Block[]; onAsk: (q: string) => void }) {
  return (
    <div className="surface space-y-4 p-5">
      {blocks.map((b, i) => <BlockView key={i} block={b} onAsk={onAsk} />)}
    </div>
  );
}

export function AskView({
  threads, activeId, messages, sources,
}: { threads: ThreadItem[]; activeId: string | null; messages: MessageItem[]; sources: AnswerSources | null }) {
  const { live, send, clearLive } = useAsk();
  const [query, setQuery] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  // Drop the live turn once the saved one has arrived.
  useEffect(() => {
    if (live?.messageId && messages.some((m) => m.id === live.messageId)) clearLive();
  }, [live, messages, clearLive]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, live?.blocks.length]);

  const shown = useMemo(() => {
    if (!live || (live.threadId && activeId && live.threadId !== activeId)) return messages;
    return messages.filter((m, i) => !(live.messageId === null && live.text === m.text && m.role === "user" && i === messages.length - 1));
  }, [messages, live, activeId]);
  const liveHere = live && (!live.threadId || live.threadId === activeId || !activeId);
  const filtered = threads.filter((t) => t.title.toLowerCase().includes(query.toLowerCase()));
  const lastSources = [...messages].reverse().find((m) => m.role === "goonj" && (m.meta as { sources?: AnswerSources }).sources)?.meta as { sources?: AnswerSources } | undefined;
  const panel = (liveHere && live?.sources) || sources || lastSources?.sources || null;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)_260px]">
      <aside className="hidden lg:block">
        <div className="surface p-3">
          <label className="flex h-10 items-center gap-2 rounded-xl border border-border px-3">
            <Search className="size-4 text-muted-foreground" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search threads" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
          </label>
          <ul className="mt-2 space-y-1">
            {filtered.map((t) => (
              <li key={t.id}>
                <Link href={`/ask/${t.id}`} className={cn("block rounded-xl px-3 py-2.5", t.id === activeId ? "bg-violet-soft" : "hover:bg-accent")}>
                  <p className="truncate text-sm font-semibold text-ink">{t.title}</p>
                  <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="rounded-md bg-violet-soft px-1.5 py-0.5 font-semibold text-violet">Analytics</span>
                    <span className="truncate">{t.summary}</span>
                  </p>
                </Link>
              </li>
            ))}
            {filtered.length === 0 && <li className="px-3 py-4 text-sm text-muted-foreground">No threads yet. Ask something!</li>}
          </ul>
        </div>
      </aside>

      <section className="min-w-0 space-y-4 pb-48">
        {messages.length === 0 && !live && (
          <div className="surface p-8 text-center">
            <h2 className="text-xl font-bold text-ink">Ask this page anything</h2>
            <p className="mt-2 text-muted-foreground">Hold Space or tap the mic. Try one of these:</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {["October ke reels jo raat 8 baje ke baad post hue, baaki se compare karo", "Meri last reel kyun nahi chali?", "Kab post karun?"].map((q) => (
                <button key={q} onClick={() => send(q)} className="rounded-full border border-border bg-white px-3.5 py-1.5 text-sm hover:bg-accent">{q}</button>
              ))}
            </div>
          </div>
        )}
        {shown.map((m) =>
          m.role === "user" ? <UserBubble key={m.id} text={m.text} meta={m.meta as UserMeta} /> : <AnswerCard key={m.id} blocks={m.blocks} onAsk={(q) => send(q, { via: "typed" }, activeId ?? undefined)} />,
        )}
        {liveHere && live && (
          <>
            {!messages.some((m) => m.role === "user" && m.text === live.text && m.id) || live.messageId === null ? null : null}
            <UserBubble text={live.text} meta={live.meta} />
            {live.blocks.length > 0 && <AnswerCard blocks={live.blocks} onAsk={(q) => send(q, { via: "typed" }, live.threadId ?? undefined)} />}
            {live.status && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />{live.status}…</p>}
            {live.error && <p role="alert" className="rounded-xl bg-destructive-soft px-4 py-3 text-sm text-destructive">{live.error}</p>}
          </>
        )}
        <div ref={endRef} />
      </section>

      <aside className="hidden space-y-4 lg:block">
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
            {TRY_ASKING.map((q) => (
              <li key={q}><button onClick={() => send(q, { via: "typed" }, activeId ?? undefined)} className="w-full rounded-xl bg-muted px-3 py-2.5 text-left text-sm text-ink hover:bg-accent">&ldquo;{q}&rdquo;</button></li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
