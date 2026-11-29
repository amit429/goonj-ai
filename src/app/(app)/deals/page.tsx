import type { Metadata } from "next";
import { DealsView, type DealsTab } from "@/components/deals/deals-view";
import { rateSuggestions } from "@/lib/deals/rates";
import { dealStats } from "@/lib/deals/stats";
import { STEPS, type Step } from "@/lib/deals/types";
import { NICHES } from "@/lib/onboarding/catalogue";
import { nicheChoicesSchema } from "@/lib/onboarding/schemas";
import { formatCompact } from "@/lib/format";
import { db } from "@/server/db";
import { loadContacts, loadDeals, loadRateCard } from "@/server/deals/queries";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Brand deals" };
const TABS: DealsTab[] = ["pipeline", "table", "payments", "contacts", "rate"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function DealsPage({ searchParams }: PageProps<"/deals">) {
  const user = await requireUser();
  const sp = await searchParams;
  const tab = TABS.find((t) => t === sp.tab) ?? "pipeline";
  const dealParam = typeof sp.deal === "string" && UUID.test(sp.deal) ? sp.deal : null;
  const stage = typeof sp.stage === "string" ? (STEPS.find((s) => s === sp.stage) ?? null) : null;

  const [deals, contacts, rate, profile] = await Promise.all([loadDeals(user.id), loadContacts(user.id), loadRateCard(user.id), db.creatorProfile.findUnique({ where: { userId: user.id }, include: { ownAccount: true } })]);
  const niches = nicheChoicesSchema.safeParse(profile?.niches);
  const niche = niches.success && niches.data[0] ? NICHES.find((n) => n.id === niches.data[0].id)?.label.toLowerCase() : null;
  const followers = profile?.ownAccount?.followers ?? null;
  const researchAsk = `What do brands in India typically pay a ${niche ?? "content"} creator${followers ? ` with about ${formatCompact(followers)} Instagram followers` : ""} for one reel, and how much extra for usage rights and exclusivity?`;

  return (
    <DealsView
      data={{ deals, contacts, rate: { items: rate.items, terms: rate.terms }, suggestions: rateSuggestions(deals), stats: dealStats(deals), creator: { name: user.name, handle: profile?.ownAccount ? `@${profile.ownAccount.username}` : user.name }, researchAsk }}
      tab={tab}
      selectedId={dealParam}
      initialStage={stage as Step | null}
    />
  );
}
