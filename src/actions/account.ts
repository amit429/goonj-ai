"use server";

import { isLanguageId } from "@/lib/language";
import { db } from "@/server/db";
import { getCurrentUser } from "@/server/session";

/** The language Goonj listens in, answers in and cleans up speech into. */
export async function setLanguageAction(language: string): Promise<{ ok: boolean }> {
  const user = await getCurrentUser();
  if (!user || !isLanguageId(language)) return { ok: false };
  await db.user.update({ where: { id: user.id }, data: { preferredLang: language } });
  return { ok: true };
}
