"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { BoardCommand } from "@/lib/ideas/commands";
import { type EditTarget, type IdeaStatus, IDEA_STATUSES, LANGS, type Lang, DURATIONS, editTargetSchema, targetKey, targetLabel } from "@/lib/ideas/types";
import type { ScriptView } from "@/lib/ideas/view";
import { loadAskContext } from "@/server/ask/context";
import { db } from "@/server/db";
import { draftIdea, interpretBoardCommand } from "@/server/ideas/board";
import { applyEdit, currentValue } from "@/lib/ideas/edit";
import { applyPlan, planEdits, writeScript } from "@/server/ideas/script-writer";
import { getScriptView, loadBody, restoreVersion, saveEdit, saveScript } from "@/server/ideas/scripts";
import { aiAvailable } from "@/server/ai/gemini";
import { getCurrentUser } from "@/server/session";

type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });

async function me() {
  return getCurrentUser();
}
const touch = () => revalidatePath("/ideas");

// ─── Board ──────────────────────────────────────────────────────────────────

export async function moveIdea(id: string, status: IdeaStatus): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  z.string().uuid().parse(id);
  z.enum(IDEA_STATUSES).parse(status);
  const { count } = await db.idea.updateMany({ where: { id, userId: user.id }, data: { status } });
  touch();
  return count ? { ok: true } : fail("That idea is gone.");
}

export async function deleteIdea(id: string): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  z.string().uuid().parse(id);
  await db.idea.deleteMany({ where: { id, userId: user.id } });
  touch();
  return { ok: true };
}

/** "Speak an idea": a spoken or typed idea becomes a card in the Idea column. */
export async function createIdeaFromText(text: string): Promise<{ ok: true; id: string; title: string; by: "gemini" | "rules" } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  const clean = z.string().trim().min(3).max(100_000).safeParse(text);
  if (!clean.success) return fail("Say a little more about the idea.");
  const ctx = await loadAskContext(user.id, user.preferredLang);
  const { draft, by } = await draftIdea(clean.data, ctx);
  const idea = await db.idea.create({
    data: { userId: user.id, title: draft.title.slice(0, 140), hook: draft.hook, format: draft.format, pillar: draft.pillar, effort: draft.effort, why: draft.why, origin: "voice" },
  });
  touch();
  return { ok: true, id: idea.id, title: idea.title, by };
}

export type BoardOutcome =
  | { ok: true; message: string; filter?: { pillar: string | null }; highlight?: string[]; open?: { ideaId: string; scriptId: string }; changed: boolean }
  | Fail;

/** One spoken command on the board: it is carried out, or answered, and the result is explained. */
export async function runBoardCommand(text: string): Promise<BoardOutcome> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  const said = z.string().trim().min(2).max(100_000).safeParse(text);
  if (!said.success) return fail("I didn't catch that.");

  const [ideas, todos] = await Promise.all([
    db.idea.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { id: true, title: true, status: true, pillar: true, effort: true, hook: true } }),
    db.todo.findMany({ where: { userId: user.id }, orderBy: [{ done: "asc" }, { createdAt: "desc" }], select: { id: true, text: true, done: true } }),
  ]);
  const cmd: BoardCommand = await interpretBoardCommand(said.data, ideas, todos);
  const title = (id: string) => ideas.find((i) => i.id === id)?.title ?? "that idea";

  switch (cmd.kind) {
    case "move": {
      await db.idea.updateMany({ where: { id: cmd.ideaId, userId: user.id }, data: { status: cmd.status } });
      touch();
      return { ok: true, changed: true, highlight: [cmd.ideaId], message: `Moved “${title(cmd.ideaId)}” to ${cmd.status === "idea" ? "Idea" : cmd.status[0].toUpperCase() + cmd.status.slice(1)}.` };
    }
    case "filter":
      return { ok: true, changed: false, filter: { pillar: cmd.pillar }, message: cmd.pillar ? `Showing ${cmd.pillar} ideas.` : "Showing every idea." };
    case "answer":
      return { ok: true, changed: false, highlight: cmd.ideaIds, message: cmd.text };
    case "todo_done": {
      await db.todo.updateMany({ where: { id: cmd.todoId, userId: user.id }, data: { done: true } });
      touch();
      return { ok: true, changed: true, message: `Ticked off “${todos.find((t) => t.id === cmd.todoId)?.text ?? "to-do"}”.` };
    }
    case "add_todo": {
      await db.todo.create({ data: { userId: user.id, text: cmd.text.slice(0, 200) } });
      touch();
      return { ok: true, changed: true, message: `Added to-do: ${cmd.text.slice(0, 80)}` };
    }
    case "create_idea": {
      const r = await createIdeaFromText(cmd.text);
      return r.ok ? { ok: true, changed: true, highlight: [r.id], message: `Added a new idea: “${r.title}”.` } : r;
    }
    case "write_script": {
      const r = await generateScriptFor(cmd.ideaId, { durationS: cmd.durationS ?? 30, lang: cmd.lang ?? (user.preferredLang === "hindi" ? "hindi" : user.preferredLang === "english" ? "english" : "hinglish") });
      return r.ok ? { ok: true, changed: true, open: { ideaId: cmd.ideaId, scriptId: r.scriptId }, message: `Script ready for “${title(cmd.ideaId)}”.` } : r;
    }
    default:
      return { ok: true, changed: false, message: "I couldn't tell what to do with that. Try “Hostel food ko Ready mein daalo”, or say a new idea." };
  }
}

// ─── To-dos, plans and hooks ────────────────────────────────────────────────

export async function setTodoDone(id: string, done: boolean): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  z.string().uuid().parse(id);
  await db.todo.updateMany({ where: { id, userId: user.id }, data: { done } });
  touch();
  return { ok: true };
}

export async function addTodo(text: string): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  const t = z.string().trim().min(2).max(200).safeParse(text);
  if (!t.success) return fail("Write what needs doing.");
  await db.todo.create({ data: { userId: user.id, text: t.data } });
  touch();
  return { ok: true };
}

export async function deleteTodo(id: string): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  await db.todo.deleteMany({ where: { id: z.string().uuid().parse(id), userId: user.id } });
  touch();
  return { ok: true };
}

export async function deletePlan(id: string): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  await db.plan.deleteMany({ where: { id: z.string().uuid().parse(id), userId: user.id } });
  touch();
  return { ok: true };
}

export async function saveHook(text: string, ideaId: string | null, source: "script" | "voice" | "manual" = "script"): Promise<{ ok: true; saved: boolean } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  const t = z.string().trim().min(3).max(300).safeParse(text);
  if (!t.success) return fail("That hook is empty.");
  const res = await db.savedHook.createMany({ skipDuplicates: true, data: [{ userId: user.id, text: t.data, ideaId, source }] });
  touch();
  return { ok: true, saved: res.count > 0 };
}

export async function deleteHook(id: string): Promise<{ ok: true } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  await db.savedHook.deleteMany({ where: { id: z.string().uuid().parse(id), userId: user.id } });
  touch();
  return { ok: true };
}

// ─── Scripts ────────────────────────────────────────────────────────────────

const scriptParams = z.object({ durationS: z.number().refine((d) => (DURATIONS as readonly number[]).includes(d)), lang: z.enum(LANGS) });

/** Writes (or rewrites) the script for an idea with the strongest model. */
export async function generateScriptFor(ideaId: string, params: { durationS: number; lang: Lang }): Promise<{ ok: true; scriptId: string; version: number; by: "gemini" | "rules" } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  const p = scriptParams.safeParse(params);
  if (!p.success) return fail("Pick 15, 30, 45 or 60 seconds.");
  const idea = await db.idea.findFirst({ where: { id: z.string().uuid().parse(ideaId), userId: user.id } });
  if (!idea) return fail("That idea is gone.");
  try {
    const ctx = await loadAskContext(user.id, user.preferredLang);
    const had = await db.script.findUnique({ where: { ideaId: idea.id }, select: { version: true } });
    const { body, by } = await writeScript({ idea, ctx, ...p.data });
    const saved = await saveScript({ userId: user.id, ideaId: idea.id, body, ...p.data, change: had ? `Rewritten · ${p.data.durationS}s ${p.data.lang}` : `First draft · ${p.data.durationS}s ${p.data.lang}` });
    touch();
    return { ok: true, scriptId: saved.id, version: saved.version, by };
  } catch (error) {
    console.error("[ideas] script failed", error);
    return fail("Couldn't write that script just now. Try again in a moment.");
  }
}

export type VoiceEditOutcome =
  | { ok: true; view: ScriptView; understood: string; versionBefore: number; changes: { key: string; label: string; before: string; after: string; options: string[] }[] }
  | Fail;

/**
 * Whatever the creator says about the script: work out which parts it touches
 * (one or many: hook, lines, on-screen text, shots, caption, tags) and change
 * them together, as a single version. A selected part is only a hint for "isko".
 */
export async function editScriptByVoice(scriptId: string, instruction: string, selectedKey: string | null): Promise<VoiceEditOutcome> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  const said = z.string().trim().min(2).max(4000).safeParse(instruction);
  if (!said.success) return fail("Say what you want changed.");
  if (!aiAvailable()) return fail("Changing the script by voice isn’t switched on here. You can still type into any line.");
  const loaded = await loadBody(user.id, z.string().uuid().parse(scriptId));
  if (!loaded) return fail("That script is gone.");
  const { script, body } = loaded;

  let selected: EditTarget | null = null;
  if (selectedKey) {
    const [field, i] = selectedKey.split(":");
    const parsed = editTargetSchema.safeParse(i === undefined ? { field } : { field, index: Number(i) });
    selected = parsed.success ? parsed.data : null;
  }

  try {
    const plan = await planEdits({ body, instruction: said.data, selected, lang: script.lang as Lang, durationS: script.durationS });
    const { body: next, applied } = applyPlan(body, plan.changes);
    if (applied.length === 0) {
      const view = await getScriptView(user.id, script.id);
      return view ? { ok: true, view, understood: plan.understood, versionBefore: script.version, changes: [] } : fail("That script is gone.");
    }
    const labels = applied.map((a) => targetLabel(a.target));
    const note = `${labels.slice(0, 3).join(", ")}${labels.length > 3 ? ` +${labels.length - 3}` : ""}: ${said.data.slice(0, 50)}`;
    const version = await saveEdit({ scriptId: script.id, body: next, change: note });
    touch();
    const view = await getScriptView(user.id, script.id);
    if (!view) return fail("That script is gone.");
    return {
      ok: true,
      view,
      understood: plan.understood,
      versionBefore: version - 1,
      changes: applied.map((a) => ({ key: targetKey(a.target), label: targetLabel(a.target), before: a.before, after: a.after, options: a.options })),
    };
  } catch (error) {
    console.error("[ideas] voice edit failed", error);
    return fail("Couldn't change that just now. Try again.");
  }
}

/** Typing into a line by hand, or picking one of the other rewrites. */
export async function setScriptPart(scriptId: string, rawTarget: EditTarget, value: string): Promise<{ ok: true; view: ScriptView } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  const parsedTarget = editTargetSchema.safeParse(rawTarget);
  if (!parsedTarget.success) return fail("Pick a part of the script to change.");
  const target: EditTarget = parsedTarget.data;
  const v = z.string().trim().min(1).max(4000).safeParse(value);
  if (!v.success) return fail("That can't be empty.");
  const loaded = await loadBody(user.id, z.string().uuid().parse(scriptId));
  if (!loaded) return fail("That script is gone.");
  if (currentValue(loaded.body, target) === v.data) {
    const same = await getScriptView(user.id, scriptId);
    return same ? { ok: true, view: same } : fail("That script is gone.");
  }
  await saveEdit({ scriptId, body: applyEdit(loaded.body, target, v.data), change: `${targetLabel(target)} edited` });
  touch();
  const view = await getScriptView(user.id, scriptId);
  return view ? { ok: true, view } : fail("That script is gone.");
}

export async function restoreScriptVersion(scriptId: string, version: number): Promise<{ ok: true; view: ScriptView } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  const next = await restoreVersion(user.id, z.string().uuid().parse(scriptId), z.number().int().positive().parse(version));
  if (!next) return fail("That version isn't there.");
  touch();
  const view = await getScriptView(user.id, scriptId);
  return view ? { ok: true, view } : fail("That script is gone.");
}

export async function setScriptStatus(scriptId: string, status: "draft" | "ready"): Promise<{ ok: true; view: ScriptView } | Fail> {
  const user = await me();
  if (!user) return fail("Sign in again.");
  const s = await db.script.findFirst({ where: { id: z.string().uuid().parse(scriptId), userId: user.id }, select: { id: true, ideaId: true } });
  if (!s) return fail("That script is gone.");
  await db.script.update({ where: { id: s.id }, data: { status } });
  // "Ready" on the script moves its idea to the Ready column too (and back to Scripting when reopened).
  await db.idea.updateMany({ where: { id: s.ideaId, userId: user.id, status: status === "ready" ? "scripting" : "ready" }, data: { status: status === "ready" ? "ready" : "scripting" } });
  touch();
  const view = await getScriptView(user.id, s.id);
  return view ? { ok: true, view } : fail("That script is gone.");
}
