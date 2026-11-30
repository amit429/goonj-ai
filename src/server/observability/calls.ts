import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import type { Prisma } from "@/generated/prisma/client";
import type { CallRecord } from "@/lib/calls";
import { db } from "../db";

/**
 * A record of every call to HikerAPI and Gemini, so "why did that fail?" can
 * be answered from the app instead of guessed. Writing it must never break
 * the call it describes: every failure here is swallowed.
 */
export type CallContext = { userId?: string; reportId?: string; stage?: string; lang?: string };
const store = new AsyncLocalStorage<CallContext>();

/** Everything recorded inside `fn` is tagged with this context (merged with any outer one). */
export const withCallContext = <T>(ctx: CallContext, fn: () => Promise<T>): Promise<T> => store.run({ ...store.getStore(), ...ctx }, fn);

/** Tags the rest of this request with the signed-in user. Best effort: a missing tag only means an untagged row. */
export function tagUser(userId: string, lang?: string) {
  try {
    store.enterWith({ ...store.getStore(), userId, ...(lang ? { lang } : {}) });
  } catch {
    /* not inside an async context */
  }
}


/** The signed-in user's language for this request, if known. */
export const currentLanguage = () => store.getStore()?.lang;

/** Replaced in tests to see what would be written. */
export type CallSink = (row: CallRecord & CallContext) => Promise<void> | void;
let sink: CallSink | null = null;
export const setCallSink = (next: CallSink | null) => { sink = next; };

const clip = (s: string | null | undefined, n: number) => (s ? s.replace(/\s+/g, " ").slice(0, n) : null);
const RETENTION_DAYS = 14;

export async function recordCall(rec: CallRecord): Promise<void> {
  const ctx = store.getStore() ?? {};
  try {
    if (sink) return void (await sink({ ...rec, ...ctx }));
    await db.apiCall.create({
      data: {
        provider: rec.provider,
        name: rec.name,
        params: (rec.params ?? undefined) as Prisma.InputJsonValue | undefined,
        outcome: rec.outcome,
        status: rec.status ?? null,
        errorCode: rec.errorCode ?? null,
        detail: clip(rec.detail, 400),
        ms: Math.round(rec.ms ?? 0),
        bytes: rec.bytes ?? null,
        attempt: rec.attempt ?? 0,
        userId: ctx.userId ?? null,
        reportId: ctx.reportId ?? null,
        stage: ctx.stage ?? null,
      },
    });
    // Keep the table small: about one write in fifty also clears out old rows.
    if (Math.random() < 0.02) await db.apiCall.deleteMany({ where: { at: { lt: new Date(Date.now() - RETENTION_DAYS * 86_400_000) } } });
  } catch (error) {
    console.warn("[calls] couldn't record a call:", (error as Error).message);
  }
}
