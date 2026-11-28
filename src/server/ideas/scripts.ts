import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { type Lang, type ScriptBody, storedBodySchema } from "@/lib/ideas/types";
import type { ScriptView } from "@/lib/ideas/view";
import { db } from "../db";

const json = (v: unknown) => v as Prisma.InputJsonValue;

type Snapshot = ScriptBody & { durationS: number; lang: Lang };

const toBody = (s: { hook: string; beats: unknown; shotList: unknown; caption: string; keywords: string[]; hashtags: string[]; why: unknown }): ScriptBody =>
  storedBodySchema.parse({ hook: s.hook, beats: s.beats, shotList: s.shotList, caption: s.caption, keywords: s.keywords, hashtags: s.hashtags, why: s.why });

/** Saves a script (new, or a regenerated one) and records it as the next version. */
export async function saveScript(args: { userId: string; ideaId: string; body: ScriptBody; durationS: number; lang: Lang; change: string }): Promise<{ id: string; version: number }> {
  const { userId, ideaId, body, durationS, lang, change } = args;
  return db.$transaction(async (tx) => {
    const existing = await tx.script.findUnique({ where: { ideaId }, select: { id: true, version: true } });
    const version = (existing?.version ?? 0) + 1;
    const data = { durationS, lang, hook: body.hook, beats: json(body.beats), shotList: json(body.shotList), caption: body.caption, keywords: body.keywords, hashtags: body.hashtags, why: json(body.why), version };
    const script = existing
      ? await tx.script.update({ where: { id: existing.id }, data })
      : await tx.script.create({ data: { userId, ideaId, ...data } });
    await tx.scriptVersion.create({ data: { scriptId: script.id, version, snapshot: json({ ...body, durationS, lang } satisfies Snapshot), change } });
    // Writing a script moves the idea out of the first column.
    await tx.idea.updateMany({ where: { id: ideaId, userId, status: "idea" }, data: { status: "scripting" } });
    return { id: script.id, version };
  });
}

export async function getScriptView(userId: string, scriptId: string): Promise<ScriptView | null> {
  const s = await db.script.findFirst({
    where: { id: scriptId, userId },
    include: { idea: { select: { title: true, pillar: true } }, versions: { orderBy: { version: "desc" }, select: { version: true, change: true, createdAt: true } } },
  });
  if (!s) return null;
  const hookSaved = !!(await db.savedHook.findUnique({ where: { userId_text: { userId, text: s.hook } }, select: { id: true } }));
  return {
    ...toBody(s),
    id: s.id,
    ideaId: s.ideaId,
    ideaTitle: s.idea.title,
    ideaPillar: s.idea.pillar,
    durationS: s.durationS,
    lang: s.lang as Lang,
    version: s.version,
    status: s.status,
    versions: s.versions.map((v) => ({ version: v.version, change: v.change, createdAt: v.createdAt.toISOString() })),
    hookSaved,
  };
}

/** The script's current content plus how it was set, for editing. */
export async function loadBody(userId: string, scriptId: string) {
  const s = await db.script.findFirst({ where: { id: scriptId, userId } });
  return s ? { script: s, body: toBody(s) } : null;
}

/** Records an edit as the next version. */
export async function saveEdit(args: { scriptId: string; body: ScriptBody; change: string }) {
  const { scriptId, body, change } = args;
  return db.$transaction(async (tx) => {
    const cur = await tx.script.findUniqueOrThrow({ where: { id: scriptId }, select: { version: true, durationS: true, lang: true } });
    const version = cur.version + 1;
    await tx.script.update({ where: { id: scriptId }, data: { hook: body.hook, beats: json(body.beats), shotList: json(body.shotList), caption: body.caption, keywords: body.keywords, hashtags: body.hashtags, why: json(body.why), version } });
    await tx.scriptVersion.create({ data: { scriptId, version, snapshot: json({ ...body, durationS: cur.durationS, lang: cur.lang as Lang } satisfies Snapshot), change } });
    return version;
  });
}

/** Puts an earlier version's content back, as a new version (history is never rewritten). */
export async function restoreVersion(userId: string, scriptId: string, version: number) {
  const s = await db.script.findFirst({ where: { id: scriptId, userId }, select: { id: true } });
  if (!s) return null;
  const v = await db.scriptVersion.findUnique({ where: { scriptId_version: { scriptId, version } } });
  if (!v) return null;
  const snap = v.snapshot as unknown as Snapshot;
  const body = storedBodySchema.parse(snap);
  const next = await db.$transaction(async (tx) => {
    const cur = await tx.script.findUniqueOrThrow({ where: { id: scriptId }, select: { version: true } });
    const nextVersion = cur.version + 1;
    await tx.script.update({ where: { id: scriptId }, data: { durationS: snap.durationS, lang: snap.lang, hook: body.hook, beats: json(body.beats), shotList: json(body.shotList), caption: body.caption, keywords: body.keywords, hashtags: body.hashtags, why: json(body.why), version: nextVersion } });
    await tx.scriptVersion.create({ data: { scriptId, version: nextVersion, snapshot: json(snap), change: `Restored v${version}` } });
    return nextVersion;
  });
  return next;
}
