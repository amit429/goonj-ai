import "server-only";
import type { CalendarEvent } from "@/generated/prisma/client";
import { istInstant, istKeyOf, istTimeOf } from "@/lib/calendar/dates";
import type { CalItem, EventFields } from "@/lib/calendar/types";
import { formatCompact } from "@/lib/format";
import { formatInrShort, plusDays } from "@/lib/deals/money";
import { STEP_LABELS, isOpen } from "@/lib/deals/types";
import { postTitle } from "@/lib/insights/home-stats";
import { db } from "../db";
import { loadDeals } from "../deals/queries";

export const fieldsOf = (e: CalendarEvent): EventFields => ({
  kind: e.kind, title: e.title, day: istKeyOf(e.startsAt), time: istTimeOf(e.startsAt), durationMin: e.durationMin, format: e.format, location: e.location, note: e.note,
});

const hours = (min: number) => (min % 60 === 0 ? `${min / 60}h` : `${Math.round((min / 60) * 10) / 10}h`);

function eventItem(e: CalendarEvent): CalItem {
  const f = fieldsOf(e);
  const subtitle =
    e.kind === "shoot" ? ["Shoot", e.location, e.durationMin ? hours(e.durationMin) : ""].filter(Boolean).join(" · ")
    : e.kind === "post" ? [e.format || "Post", e.done ? "posted" : e.note].filter(Boolean).join(" · ")
    : ["Plan", e.location, e.note].filter(Boolean).join(" · ");
  return { id: e.id, source: "event", kind: e.kind, title: e.title, subtitle, day: f.day, time: f.time, done: e.done, event: f };
}

/** Everything on the calendar between two days (inclusive): what you planned, your deal dates, and the reels you posted. */
export async function loadCalendar(userId: string, from: string, to: string): Promise<CalItem[]> {
  const start = istInstant(from, "00:00");
  const end = istInstant(plusDays(to, 1), "00:00");

  const [events, deals, profile] = await Promise.all([
    db.calendarEvent.findMany({ where: { userId, startsAt: { gte: start, lt: end } }, orderBy: { startsAt: "asc" } }),
    loadDeals(userId),
    db.creatorProfile.findUnique({ where: { userId }, select: { ownAccountId: true } }),
  ]);
  const posted = profile?.ownAccountId
    ? await db.post.findMany({ where: { accountId: profile.ownAccountId, takenAt: { gte: start, lt: end } }, orderBy: { takenAt: "asc" }, select: { id: true, type: true, takenAt: true, views: true, hookText: true, caption: true, permalink: true } })
    : [];

  const items: CalItem[] = events.map(eventItem);
  const inRange = (day: string | null): day is string => !!day && day >= from && day <= to;

  for (const d of deals.filter((x) => isOpen(x.step))) {
    const meta = `Deal · ${STEP_LABELS[d.step]}${d.feeInr ? ` · ${formatInrShort(d.feeInr)}` : ""}`;
    const href = `/deals?deal=${d.id}`;
    for (const m of d.milestones) if (!m.done && inRange(m.dueOn)) items.push({ id: `m-${m.id}`, source: "deal", kind: "deal", title: `${d.brand} — ${m.title}`, subtitle: meta, day: m.dueOn, time: null, done: false, href });
    if (inRange(d.nextActionOn)) items.push({ id: `n-${d.id}`, source: "deal", kind: "deal", title: `${d.brand} — ${d.nextAction || "next step"}`, subtitle: meta, day: d.nextActionOn, time: null, done: false, href });
    for (const p of d.payments) if (p.status !== "received" && inRange(p.dueOn)) items.push({ id: `p-${p.id}`, source: "deal", kind: "deal", title: `${d.brand} — payment due`, subtitle: `Payment · ${formatInrShort(p.amountInr)}`, day: p.dueOn, time: null, done: false, href: `/deals?tab=payments&deal=${d.id}` });
  }

  for (const p of posted) {
    items.push({
      id: `x-${p.id}`, source: "posted", kind: "post", title: postTitle(p), subtitle: `${p.type === "reel" ? "Reel" : p.type === "carousel" ? "Carousel" : "Post"} · posted${p.views != null ? ` · ${formatCompact(p.views)} views` : ""}`,
      day: istKeyOf(p.takenAt), time: istTimeOf(p.takenAt), done: true, href: p.permalink, external: true,
    });
  }

  // Timed things in order of the clock; dated deadlines (no time) after them.
  return items.sort((a, b) => a.day.localeCompare(b.day) || (a.time ?? "99:99").localeCompare(b.time ?? "99:99") || a.title.localeCompare(b.title));
}
