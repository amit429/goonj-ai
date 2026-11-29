import { dealsToCsv } from "@/lib/deals/csv";
import { loadDeals } from "@/server/deals/queries";
import { getCurrentUser } from "@/server/session";

export const dynamic = "force-dynamic";

/** Every deal as a spreadsheet. Only the signed-in creator's own. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in to export your deals.", { status: 401 });
  const csv = dealsToCsv(await loadDeals(user.id));
  return new Response(`﻿${csv}`, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="goonj-brand-deals-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
}
