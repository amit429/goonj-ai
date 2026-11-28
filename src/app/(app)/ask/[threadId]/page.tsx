import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AskView } from "@/components/ask/ask-view";
import type { Block } from "@/lib/ask/blocks";
import { listThreads, threadWithMessages } from "@/server/ask/store";
import { usingFor } from "@/server/ask/using";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Ask" };

export default async function AskThreadPage({ params }: PageProps<"/ask/[threadId]">) {
  const user = await requireUser();
  const { threadId } = await params;
  if (!z.string().uuid().safeParse(threadId).success) notFound();
  const [thread, threads] = await Promise.all([threadWithMessages(user.id, threadId), listThreads(user.id)]);
  if (!thread) notFound();
  return (
    <div className="mx-auto max-w-[1400px] py-1">
      <AskView
        threads={threads.map((t) => ({ ...t, updatedAt: t.updatedAt.toISOString() }))}
        activeId={thread.id}
        kind={thread.kind}
        tab={thread.kind}
        using={thread.kind === "brainstorm" ? await usingFor(user.id, user.preferredLang) : null}
        messages={thread.messages.map((m) => ({ id: m.id, role: m.role, text: m.text, blocks: m.blocks as Block[], meta: m.meta as Record<string, unknown> }))}
      />
    </div>
  );
}
