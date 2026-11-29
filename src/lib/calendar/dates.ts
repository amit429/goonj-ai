import { dayKey, plusDays } from "@/lib/deals/money";

/** Calendar days are "YYYY-MM-DD" in IST; times are "HH:MM" on a 24-hour clock. */
export const IST_MS = 5.5 * 3600_000;

export const istKeyOf = (d: Date) => {
  const t = new Date(d.getTime() + IST_MS);
  return dayKey(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
};

export const istTimeOf = (d: Date) => {
  const t = new Date(d.getTime() + IST_MS);
  return `${String(t.getUTCHours()).padStart(2, "0")}:${String(t.getUTCMinutes()).padStart(2, "0")}`;
};

/** The moment a day and clock time is, in IST. */
export function istInstant(day: string, time: string | null): Date {
  const [y, m, d] = day.split("-").map(Number);
  const [h, mi] = (time ?? "00:00").split(":").map(Number);
  return new Date(Date.UTC(y, m - 1, d, h, mi) - IST_MS);
}

/** 0 = Sunday. */
export const weekdayOf = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

/** The Monday of the week a day is in. */
export const mondayOf = (key: string) => plusDays(key, -((weekdayOf(key) + 6) % 7));

export const weekDays = (key: string) => Array.from({ length: 7 }, (_, i) => plusDays(mondayOf(key), i));

export const monthStart = (key: string) => `${key.slice(0, 7)}-01`;
export const monthKey = (key: string) => key.slice(0, 7);

/** Whole weeks (Monday first) that cover the month a day is in. */
export function monthGrid(key: string): string[][] {
  const first = monthStart(key);
  const [y, m] = first.split("-").map(Number);
  const last = dayKey(y, m, new Date(Date.UTC(y, m, 0)).getUTCDate());
  const weeks: string[][] = [];
  for (let start = mondayOf(first); start <= last; start = plusDays(start, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => plusDays(start, i)));
  return weeks;
}

export const shiftMonth = (key: string, by: number) => {
  const [y, m] = key.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + by, 1));
  return dayKey(t.getUTCFullYear(), t.getUTCMonth() + 1, 1);
};

const fmt = (key: string, o: Intl.DateTimeFormatOptions) => { const [y, m, d] = key.split("-").map(Number); return new Intl.DateTimeFormat("en-IN", { ...o, timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d))); };
export const monthName = (key: string) => fmt(key, { month: "long" });
export const monthYear = (key: string) => fmt(key, { month: "long", year: "numeric" });
export const dayShort = (key: string) => fmt(key, { weekday: "short" });
export const dayLong = (key: string) => fmt(key, { weekday: "long", day: "numeric", month: "short" });
export const dayNumber = (key: string) => Number(key.slice(8, 10));
