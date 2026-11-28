"use client";

import { createContext, useCallback, useEffect, useContext, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { AnswerSources, Block, UserMeta } from "@/lib/ask/blocks";
import { streamAsk } from "@/lib/ask/client";
import type { AskMode } from "@/lib/ask/plan";

export type LiveTurn = {
  threadId: string | null;
  text: string;
  meta: UserMeta;
  blocks: Block[];
  status: string | null;
  sources: AnswerSources | null;
  messageId: string | null;
  error: string | null;
};

type AskState = {
  live: LiveTurn | null;
  busy: boolean;
  send: (text: string, meta?: UserMeta, threadId?: string, mode?: AskMode) => void;
  clearLive: () => void;
};

const Ctx = createContext<AskState | null>(null);
export const useAsk = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAsk must be used inside AskProvider");
  return v;
};

/** Holds the turn that is streaming in, so any page's voice bar can start it. */
export function AskProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [live, setLive] = useState<LiveTurn | null>(null);
  const [busy, setBusy] = useState(false);
  const pathRef = useRef(pathname);
  // The thread this conversation is in. Remembered from the stream so a quick
  // follow-up still lands in it before the URL has caught up.
  const threadRef = useRef<string | null>(null);
  const busyRef = useRef(false);
  const prevPath = useRef(pathname);
  useEffect(() => {
    const was = prevPath.current;
    prevPath.current = pathname;
    pathRef.current = pathname;
    const inThread = pathname.match(/^\/ask\/([0-9a-f-]{36})/)?.[1];
    if (inThread) threadRef.current = inThread;
    // Leaving a thread for a landing page (Back, or another tab) forgets it, even if an
    // answer is still streaming; the next thing you say starts a new thread.
    else if (/^\/ask\/[0-9a-f-]{36}/.test(was) || !pathname.startsWith("/ask")) threadRef.current = null;
  }, [pathname]);

  const send = useCallback(
    (text: string, meta: UserMeta = { via: "typed" }, threadId?: string, forcedMode?: AskMode) => {
      const current = pathRef.current.match(/^\/ask\/([0-9a-f-]{36})/)?.[1];
      // "" means start a new thread; undefined means continue the one on screen.
      const tid = threadId === "" ? undefined : (threadId ?? current ?? threadRef.current ?? undefined);
      if (threadId === "") threadRef.current = null;
      busyRef.current = true;
      setBusy(true);
      setLive({ threadId: tid ?? null, text, meta, blocks: [], status: "Understanding your question", sources: null, messageId: null, error: null });
      if (!pathRef.current.startsWith("/ask")) router.push(tid ? `/ask/${tid}` : "/ask");
      const patch = (fn: (t: LiveTurn) => LiveTurn) => setLive((t) => (t ? fn(t) : t));
      // On the Ask page, the tab in the URL says what the user is doing.
      const tab = new URLSearchParams(window.location.search).get("tab");
      const mode = forcedMode ?? (pathRef.current === "/ask" && (tab === "dump" || tab === "brainstorm") ? tab : undefined);
      void streamAsk({ text, meta, threadId: tid, mode }, (e) => {
        switch (e.event) {
          case "thread":
            threadRef.current = e.data.id;
            patch((t) => ({ ...t, threadId: e.data.id }));
            if (!tid) router.replace(`/ask/${e.data.id}`);
            break;
          case "status": patch((t) => ({ ...t, status: e.data.label })); break;
          case "block": patch((t) => ({ ...t, blocks: [...t.blocks, e.data] })); break;
          case "sources": patch((t) => ({ ...t, sources: e.data })); break;
          case "done":
            patch((t) => ({ ...t, status: null, messageId: e.data.messageId }));
            busyRef.current = false;
            setBusy(false);
            router.refresh();
            break;
          case "error":
            patch((t) => ({ ...t, status: null, error: e.data.message }));
            busyRef.current = false;
            setBusy(false);
            break;
        }
      }).catch(() => {
        patch((t) => ({ ...t, status: null, error: "The connection dropped. Try again." }));
        busyRef.current = false;
        setBusy(false);
      });
    },
    [router],
  );

  const value = useMemo(() => ({ live, busy, send, clearLive: () => setLive(null) }), [live, busy, send]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
