import type { Metadata } from "next";
import { LinkLabHome } from "@/components/linklab/link-lab-home";
import { capabilities } from "@/server/capabilities";
import { sampleExampleLinks } from "@/server/instagram/sample-data";
import { listReports } from "@/server/linklab/reports";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Link Lab" };

export default async function LinkLabPage({ searchParams }: PageProps<"/link-lab">) {
  const user = await requireUser();
  const raw = (await searchParams).url;
  const initialUrl = typeof raw === "string" ? raw.slice(0, 300) : "";
  return <LinkLabHome reports={await listReports(user.id)} examples={sampleExampleLinks()} initialUrl={initialUrl} liveKey={capabilities.instagram === "hiker"} />;
}
