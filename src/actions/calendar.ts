"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { describeCalOps, parseCalendarSpeech } from "@/lib/calendar/speech";
import { istInstant, istTimeOf, istKeyOf } from "@/lib/calendar/dates";
import type { CalOp, EventFields } from "@/lib/calendar/types";
import { plusDays, todayKey } from "@/lib/deals/money";
import { db } from "@/server/db";
import { fieldsOf, loadCalendar } from "@/server/calendar/queries";
import { getCurrentUser } from "@/server/session";

type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });
const touch = () => revalidatePath("/calendar");

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable();
const fieldsSchema = z.object({
  kind: z.enum(["post", "shoot", "other"]),
  title: z.string().trim().min(1, "Give it a name").max(140),
  day,
  time,
  durationMin: z.number().int().min(5).max(1440).nullable(),
  format: z.string().trim().max(30).default(""),
  location: z.string().trim().max(120).default(""),
  note: z.string().trim().max(400).default(""),
});
const uuid = z.string().uuid();
const opSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("add"), fields: fieldsSchema }),
  z.object({ type: z.literal("move"), id: uuid, title: z.string(), from: z.object({ day, time }), to: z.object({ day, time }) }),
  z.object({ type: z.literal("delete"), id: uuid, title: z.string(), fields: fieldsSchema }),
]);

const data = (f: EventFields) => ({ kind: f.kind, title: f.title, startsAt: istInstant(f.day, f.time), durationMin: f.durationMin, format: f.format, location: f.location, note: f.note });

// ─── Say it ─────────────────────────────────────────────────────────────────

export type CalendarProposal = { ops: CalOp[]; lines: string[]; clarify?: string };

/** Understands something said about the calendar. Nothing changes until it is confirmed. */
export async function proposeCalendar(text: string): Promise<{ ok: true; proposal: CalendarProposal } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const said = text.trim().slice(0, 1200);
  if (!said) return fail("Say what is planned.");
  const today = todayKey();
  const items = await loadCalendar(user.id, plusDays(today, -30), plusDays(today, 120));
  const { ops, clarify } = parseCalendarSpeech(said, items);
  return { ok: true, proposal: { ops, lines: describeCalOps(ops), clarify } };
}

/** Does what was confirmed. Hands back the opposite, so Undo can put everything back exactly. */
export async function applyCalendar(ops: CalOp[]): Promise<{ ok: true; lines: string[]; undo: CalOp[] } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const parsed = z.array(opSchema).min(1).max(20).safeParse(ops);
  if (!parsed.success) return fail("That didn't look right. Try saying it again.");
  const undo: CalOp[] = [];
  try {
    await db.$transaction(async (tx) => {
      for (const op of parsed.data) {
        if (op.type === "add") {
          const row = await tx.calendarEvent.create({ data: { userId: user.id, ...data(op.fields) } });
          undo.unshift({ type: "delete", id: row.id, title: op.fields.title, fields: op.fields });
        } else if (op.type === "move") {
          const row = await tx.calendarEvent.findFirst({ where: { id: op.id, userId: user.id } });
          if (!row) throw new Error("gone");
          await tx.calendarEvent.update({ where: { id: row.id }, data: { startsAt: istInstant(op.to.day, op.to.time ?? istTimeOf(row.startsAt)) } });
          undo.unshift({ type: "move", id: row.id, title: row.title, from: op.to, to: { day: istKeyOf(row.startsAt), time: istTimeOf(row.startsAt) } });
        } else {
          const row = await tx.calendarEvent.findFirst({ where: { id: op.id, userId: user.id } });
          if (!row) throw new Error("gone");
          await tx.calendarEvent.delete({ where: { id: row.id } });
          undo.unshift({ type: "add", fields: fieldsOf(row) });
        }
      }
    });
  } catch {
    return fail("Something on your calendar changed. Say it again.");
  }
  touch();
  return { ok: true, lines: describeCalOps(parsed.data), undo };
}

// ─── By hand ────────────────────────────────────────────────────────────────

export async function saveEvent(id: string | null, input: EventFields): Promise<{ ok: true } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  const p = fieldsSchema.safeParse(input);
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Check the details.");
  if (id) {
    const row = await db.calendarEvent.findFirst({ where: { id: uuid.parse(id), userId: user.id } });
    if (!row) return fail("That's gone from your calendar.");
    await db.calendarEvent.update({ where: { id: row.id }, data: data(p.data) });
  } else {
    await db.calendarEvent.create({ data: { userId: user.id, ...data(p.data) } });
  }
  touch();
  return { ok: true };
}

export async function removeEvent(id: string): Promise<{ ok: true } | Fail> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.");
  await db.calendarEvent.deleteMany({ where: { id: uuid.parse(id), userId: user.id } });
  touch();
  return { ok: true };
}
