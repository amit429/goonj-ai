import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BriefView } from "@/components/research/brief-view";
import { ResearchShell, type ResearchTab } from "@/components/research/research-shell";
import { getBrief, listBriefs } from "@/server/research/store";
import { env } from "@/server/env";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Research brief" };
// Searching the web and reading a niche on Instagram can take a minute or two.
export const maxDuration = 150;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TABS: ResearchTab[] = ["briefs", "saved", "scheduled"];

export default async function BriefPage({ params, searchParams }: PageProps<"/research/[briefId]">) {
  const { briefId } = await params;
  if (!UUID.test(briefId)) notFound();
  const user = await requireUser();
  const brief = await getBrief(user.id, briefId);
  if (!brief) notFound();
  const sp = await searchParams;
  const tab = TABS.find((t) => t === sp.tab) ?? "briefs";
  return (
    <ResearchShell briefs={await listBriefs(user.id)} tab={tab} activeId={brief.id}>
      <BriefView key={brief.id} initial={brief} diagnostics={env.DIAGNOSTICS_ENABLED} />
    </ResearchShell>
  );
}
