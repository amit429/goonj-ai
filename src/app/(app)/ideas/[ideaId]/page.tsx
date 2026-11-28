import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ScriptEditor } from "@/components/ideas/script-editor";
import { bestPostingTime } from "@/lib/insights/presets";
import { loadAskContext } from "@/server/ask/context";
import { db } from "@/server/db";
import { getScriptView } from "@/server/ideas/scripts";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Script" };
// Writing a script with the strongest model can take up to a minute.
export const maxDuration = 120;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ScriptPage({ params }: PageProps<"/ideas/[ideaId]">) {
  const { ideaId } = await params;
  if (!UUID.test(ideaId)) notFound();
  const user = await requireUser();
  const idea = await db.idea.findFirst({ where: { id: ideaId, userId: user.id }, include: { script: { select: { id: true } } } });
  if (!idea) notFound();
  const [script, ctx] = await Promise.all([idea.script ? getScriptView(user.id, idea.script.id) : null, loadAskContext(user.id, user.preferredLang)]);
  const window = ctx ? bestPostingTime(ctx.posts).window : null;
  return (
    <ScriptEditor
      idea={{ id: idea.id, title: idea.title, hook: idea.hook, pillar: idea.pillar }}
      script={script}
      bestWindow={window?.label ?? null}
      preferredLang={user.preferredLang}
    />
  );
}
