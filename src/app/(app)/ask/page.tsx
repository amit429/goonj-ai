import type { Metadata } from "next";
import { AskView } from "@/components/ask/ask-view";
import { listThreads } from "@/server/ask/store";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Ask" };

export default async function AskPage() {
  const user = await requireUser();
  const threads = await listThreads(user.id);
  return (
    <div className="mx-auto max-w-[1400px] py-1">
      <AskView threads={threads.map((t) => ({ ...t, updatedAt: t.updatedAt.toISOString() }))} activeId={null} kind={null} messages={[]} using={null} />
    </div>
  );
}
