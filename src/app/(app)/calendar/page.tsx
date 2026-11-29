import type { Metadata } from "next";
import { CalendarView, type CalView } from "@/components/calendar/calendar-view";
import { monthStart, shiftMonth } from "@/lib/calendar/dates";
import { plusDays, todayKey } from "@/lib/deals/money";
import { loadCalendar } from "@/server/calendar/queries";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Calendar" };
const VIEWS: CalView[] = ["week", "month", "list"];

export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  const user = await requireUser();
  const sp = await searchParams;
  const today = todayKey();
  const view = VIEWS.find((v) => v === sp.view) ?? "week";
  const day = typeof sp.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.day) ? sp.day : today;
  // Last month, this month and next month are all loaded, so moving around inside them needs no waiting.
  const from = plusDays(monthStart(shiftMonth(day, -1)), -7);
  const to = plusDays(shiftMonth(day, 2), 6);
  const lastDay = plusDays(shiftMonth(day, 2), -1);
  const items = await loadCalendar(user.id, from, lastDay > to ? lastDay : to);
  return <CalendarView items={items} today={today} initialView={view} initialDay={day} range={{ from, to: lastDay }} />;
}
