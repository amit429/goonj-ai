import type { Metadata } from "next";
import { ResearchHome } from "@/components/research/research-home";
import { ResearchShell, type ResearchTab } from "@/components/research/research-shell";
import { listBriefs } from "@/server/research/store";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Web research" };

const TABS: ResearchTab[] = ["briefs", "saved", "scheduled"];

export default async function ResearchPage({ searchParams }: PageProps<"/research">) {
  const user = await requireUser();
  const sp = await searchParams;
  const tab = TABS.find((t) => t === sp.tab) ?? "briefs";
  const ask = typeof sp.ask === "string" ? sp.ask.slice(0, 2000) : "";
  return (
    <ResearchShell briefs={await listBriefs(user.id)} tab={tab} activeId={null}>
      <ResearchHome ask={ask} />
    </ResearchShell>
  );
}
