"use client";

import { createContext, useCallback, useEffect, useContext, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { AnswerSources, Block, UserMeta } from "@/lib/ask/blocks";
import { streamAsk } from "@/lib/ask/client";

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
  send: (text: string, meta?: UserMeta, threadId?: string) => void;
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
  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  const send = useCallback(
    (text: string, meta: UserMeta = { via: "typed" }, threadId?: string) => {
      const current = pathRef.current.match(/^\/ask\/([0-9a-f-]{36})/)?.[1];
      const tid = threadId ?? current;
      setBusy(true);
      setLive({ threadId: tid ?? null, text, meta, blocks: [], status: "Understanding your question", sources: null, messageId: null, error: null });
      if (!pathRef.current.startsWith("/ask")) router.push(tid ? `/ask/${tid}` : "/ask");
      const patch = (fn: (t: LiveTurn) => LiveTurn) => setLive((t) => (t ? fn(t) : t));
      void streamAsk({ text, meta, threadId: tid }, (e) => {
        switch (e.event) {
          case "thread":
            patch((t) => ({ ...t, threadId: e.data.id }));
            if (!tid) router.replace(`/ask/${e.data.id}`);
            break;
          case "status": patch((t) => ({ ...t, status: e.data.label })); break;
          case "block": patch((t) => ({ ...t, blocks: [...t.blocks, e.data] })); break;
          case "sources": patch((t) => ({ ...t, sources: e.data })); break;
          case "done":
            patch((t) => ({ ...t, status: null, messageId: e.data.messageId }));
            setBusy(false);
            router.refresh();
            break;
          case "error":
            patch((t) => ({ ...t, status: null, error: e.data.message }));
            setBusy(false);
            break;
        }
      }).catch(() => {
        patch((t) => ({ ...t, status: null, error: "The connection dropped. Try again." }));
        setBusy(false);
      });
    },
    [router],
  );

  const value = useMemo(() => ({ live, busy, send, clearLive: () => setLive(null) }), [live, busy, send]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
