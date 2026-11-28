import type { Metadata } from "next";
import { AskView } from "@/components/ask/ask-view";
import { listThreads } from "@/server/ask/store";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Ask" };

export default async function AskPage() {
  const user = await requireUser();
  const threads = await listThreads(user.id);
  return (
    <div className="mx-auto max-w-[1400px] space-y-4 py-1">
      <h1 className="text-3xl font-bold tracking-tight text-ink">Ask</h1>
      <p className="-mt-2 text-muted-foreground">Questions about your page, answered with the numbers behind them.</p>
      <AskView threads={threads.map((t) => ({ ...t, updatedAt: t.updatedAt.toISOString() }))} activeId={null} messages={[]} sources={null} />
    </div>
  );
}
