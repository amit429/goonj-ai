import type { Metadata } from "next";
import { IdeasView, type IdeasTab } from "@/components/ideas/ideas-view";
import { pillarsSchema } from "@/lib/onboarding/schemas";
import { db } from "@/server/db";
import { loadBoard } from "@/server/ideas/board";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Ideas & scripts" };

const TABS: IdeasTab[] = ["board", "plans", "todos", "hooks", "scripts"];

export default async function IdeasPage({ searchParams }: PageProps<"/ideas">) {
  const user = await requireUser();
  const raw = (await searchParams).tab;
  const tab = TABS.find((t) => t === raw) ?? "board";
  const profile = await db.creatorProfile.findUnique({ where: { userId: user.id }, select: { pillars: true } });
  const parsed = pillarsSchema.safeParse(profile?.pillars);
  const pillars = parsed.success ? parsed.data.filter((p) => p.selected).map((p) => p.label) : [];
  return <IdeasView data={await loadBoard(user.id, pillars)} tab={tab} />;
}
