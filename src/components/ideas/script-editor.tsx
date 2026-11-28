"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Bookmark, BookmarkCheck, CalendarDays, Check, ChevronRight, Copy, History, Loader2, Pencil, Sparkles, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { editScriptByVoice, generateScriptFor, restoreScriptVersion, saveHook, setScriptPart, setScriptStatus } from "@/actions/ideas";
import { ScriptsArt } from "@/components/ideas/ideas-art";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useRegisterVoiceTarget } from "@/components/voice/voice-target";
import { inferScriptIntent } from "@/lib/ideas/commands";
import { currentValue } from "@/lib/ideas/edit";
import { pace, scriptToText } from "@/lib/ideas/export";
import { DURATIONS, type EditTarget, LANGS, type Lang, LANG_LABELS, targetLabel, wordCount } from "@/lib/ideas/types";
import type { ScriptView } from "@/lib/ideas/view";
import { cn } from "@/lib/utils";

type Idea = { id: string; title: string; hook: string; pillar: string };
const parsePart = (id: string): EditTarget => {
  const [field, i] = id.split(":");
  return (i === undefined ? { field } : { field, index: Number(i) }) as EditTarget;
};
const defaultLang = (pref: string): Lang => (pref === "hindi" ? "hindi" : pref === "english" ? "english" : "hinglish");

/** The picker and button shown before an idea has a script. */
function Setup({ idea, lang, setLang, durationS, setDurationS, busy, onWrite }: { idea: Idea; lang: Lang; setLang: (l: Lang) => void; durationS: number; setDurationS: (d: number) => void; busy: boolean; onWrite: () => void }) {
  return (
    <div className="surface mx-auto mt-4 max-w-2xl p-8 text-center">
      <div className="flex justify-center"><ScriptsArt /></div>
      <h2 className="mt-3 text-2xl font-bold tracking-tight text-ink">Write the script for this idea</h2>
      <p className="mx-auto mt-2 max-w-md text-muted-foreground">A hook, timed beats, a shot list, caption and hashtags, written from your own numbers. Takes about 30 seconds.</p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        <Segment label="Language" value={lang} options={LANGS.map((l) => ({ id: l, label: LANG_LABELS[l] }))} onChange={(v) => setLang(v as Lang)} disabled={busy} />
        <Segment label="Length" value={String(durationS)} options={DURATIONS.map((d) => ({ id: String(d), label: `${d} s` }))} onChange={(v) => setDurationS(Number(v))} disabled={busy} />
      </div>
      <button onClick={onWrite} disabled={busy} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-ink px-6 py-3 font-semibold text-white disabled:opacity-60">
        {busy ? <><Loader2 className="size-4 animate-spin" />Writing “{idea.title.slice(0, 30)}”…</> : <><Sparkles className="size-4 text-lime" />Write the script</>}
      </button>
      <p className="mt-4 text-sm text-muted-foreground">Or say it: “iska script likho, 30 second, Hinglish mein”.</p>
    </div>
  );
}

function Segment({ label, value, options, onChange, disabled }: { label: string; value: string; options: { id: string; label: string }[]; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl bg-muted p-0.5">
      {options.map((o) => (
        <button key={o.id} role="radio" aria-checked={value === o.id} disabled={disabled} onClick={() => onChange(o.id)} className={cn("rounded-lg px-3 py-1.5 text-sm font-medium transition-colors", value === o.id ? "bg-white text-ink shadow-sm" : "text-muted-foreground hover:text-ink")}>{o.label}</button>
      ))}
    </div>
  );
}

type Multi = { instruction: string; understood: string; versionBefore: number; changes: { key: string; label: string; before: string; after: string; options: string[] }[] };
type Change = {
  /** What to edit when another option is picked (differs from `key` for on-screen text). */
  editKey: string; key: string; label: string; instruction: string; options: string[]; versionBefore: number; applied: string };


type EditorState = {
  view: ScriptView | null;
  selected: string | null;
  setSelected: (id: string | null) => void;
  editing: { key: string; text: string } | null;
  setEditing: (e: { key: string; text: string } | null) => void;
  change: Change | null;
  setChange: (c: Change | null) => void;
  more: boolean;
  setMore: (f: (m: boolean) => boolean) => void;
  undo: () => Promise<void>;
  pick: (o: string) => Promise<void>;
  saveByHand: () => Promise<void>;
  flash: string[];
};
const EditorCtx = createContext<EditorState | null>(null);

/** One part of the script: tappable, selectable, editable by hand, and carrying its voice-edit banner. */
function Part({ id, label, children, className }: { id: string; label?: string; children: React.ReactNode; className?: string }) {
  const { view, selected, setSelected, editing, setEditing, change, setChange, more, setMore, undo, pick, saveByHand, flash } = useContext(EditorCtx)!;
    const active = selected === id;
    const isEditing = editing?.key === id;
    const target = parsePart(id);
    return (
      <div data-part={id} onClick={() => setSelected(id)} className={cn("group/part relative rounded-xl transition-shadow", active && "ring-2 ring-violet ring-offset-2", flash.includes(id) && !active && "bg-lime-soft ring-2 ring-lime ring-offset-2", className)}>
        {label && <p className="mb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</p>}
        {isEditing ? (
          <div onClick={(e) => e.stopPropagation()} className="col-span-full w-full min-w-0 flex-1">
            <textarea autoFocus value={editing.text} onChange={(e) => setEditing({ key: id, text: e.target.value })} rows={3} aria-label={`Edit ${targetLabel(target)}`} className="field-sizing-content block max-h-72 min-h-[4.5rem] w-full resize-none rounded-lg border border-ink bg-white p-2.5 text-[15px] leading-snug outline-none" />
            <div className="mt-1.5 flex justify-end gap-2"><button onClick={() => setEditing(null)} className="text-sm text-muted-foreground">Cancel</button><button onClick={() => void saveByHand()} className="rounded-md bg-ink px-3 py-1 text-sm font-semibold text-white">Save</button></div>
          </div>
        ) : children}
        {!isEditing && view && (
          <button aria-label={`Edit ${targetLabel(target)} by hand`} onClick={(e) => { e.stopPropagation(); setSelected(id); setEditing({ key: id, text: currentValue(view, target) }); }} className="absolute right-1 top-1 grid size-7 place-items-center rounded-md text-muted-foreground opacity-0 hover:bg-accent hover:text-ink focus:opacity-100 group-hover/part:opacity-100"><Pencil className="size-3.5" /></button>
        )}
        {change?.key === id && !isEditing && (
          <div role="status" className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg bg-lime-soft px-3 py-2 text-sm" onClick={(e) => e.stopPropagation()}>
            <span className="inline-flex items-center gap-1.5 font-medium text-ink"><span className="size-2 rounded-full bg-[#3f5a00]" />“{change.instruction}”</span>
            <span className="text-muted-foreground">Only the {change.label.toLowerCase()} changed</span>
            <span className="ml-auto flex items-center gap-2">
              <button onClick={() => setChange(null)} className="rounded-md bg-ink px-2.5 py-1 text-xs font-semibold text-white">Keep</button>
              <button onClick={() => void undo()} className="inline-flex items-center gap-1 rounded-md border border-border bg-white px-2.5 py-1 text-xs font-semibold"><Undo2 className="size-3" />Undo</button>
              {change.options.length > 1 && <button onClick={() => setMore((m) => !m)} aria-expanded={more} className="text-xs font-semibold text-ink underline underline-offset-2">{change.options.length - 1} more option{change.options.length > 2 ? "s" : ""}</button>}
            </span>
            {more && (
              <ul className="basis-full space-y-1.5">
                {change.options.filter((o) => o !== change.applied).map((o) => (
                  <li key={o}><button onClick={() => void pick(o)} className="w-full rounded-lg border border-border bg-white px-3 py-2 text-left text-sm hover:border-ink">{o}</button></li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    );
  }

export function ScriptEditor({ idea, script, bestWindow, preferredLang }: { idea: Idea; script: ScriptView | null; bestWindow: string | null; preferredLang: string }) {
  const router = useRouter();
  const [local, setLocal] = useState<ScriptView | null>(null);
  const view = local && script && local.version >= script.version ? local : script ?? local;
  const [lang, setLang] = useState<Lang>(view?.lang ?? defaultLang(preferredLang));
  const [durationS, setDurationS] = useState<number>(view?.durationS ?? 30);
  const [busy, setBusy] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [change, setChange] = useState<Change | null>(null);
  const [more, setMore] = useState(false);
  const [multi, setMulti] = useState<Multi | null>(null);
  const [flash, setFlash] = useState<string[]>([]);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [pending, setPending] = useState<{ lang: Lang; durationS: number } | null>(null);
  const [editing, setEditing] = useState<{ key: string; text: string } | null>(null);
  const [hookSaved, setHookSaved] = useState<boolean | null>(null);
  const [, startTransition] = useTransition();
  const root = useRef<HTMLDivElement>(null);

  const write = async (next: { lang: Lang; durationS: number }) => {
    setBusy(view ? "Rewriting the script…" : "Writing the script…");
    setNote(null);
    const r = await generateScriptFor(idea.id, next);
    setBusy(null);
    setPending(null);
    if (!r.ok) return setNote({ text: r.error, bad: true });
    setLang(next.lang); setDurationS(next.durationS); setLocal(null); setChange(null);
    setNote({ text: r.by === "rules" ? "First draft built from your idea's words. Add a Gemini key for a fully written script." : `Script ready · v${r.version}` });
    router.refresh();
  };

  // Whatever was said: the server works out which parts it touches and changes them together.
  const runVoiceEdit = async (text: string) => {
    if (!view) return;
    setBusy("Working out what to change…");
    setNote(null); setChange(null); setMulti(null); setMore(false);
    const r = await editScriptByVoice(view.id, text, selected);
    setBusy(null);
    if (!r.ok) return setNote({ text: r.error, bad: true });
    if (r.changes.length === 0) return setNote({ text: r.understood || "I couldn't tell what to change. Say it a little differently?" });
    setLocal(r.view);
    // The hook is also beat 1, so both light up.
    setFlash(r.changes.flatMap((c) => (c.key === "hook" ? ["hook", "beat:0"] : c.key.startsWith("onScreen:") ? [`beat:${c.key.split(":")[1]}`] : [c.key])));
    if (r.changes.length === 1) {
      const c = r.changes[0];
      const key = c.key.startsWith("onScreen:") ? `beat:${c.key.split(":")[1]}` : c.key;
      setChange({ key, editKey: c.key, label: c.label, instruction: text, options: c.options, versionBefore: r.versionBefore, applied: c.options[0] });
    } else {
      setMulti({ instruction: text, understood: r.understood, versionBefore: r.versionBefore, changes: r.changes });
    }
  };

  useEffect(() => {
    if (!flash.length) return;
    const t = setTimeout(() => setFlash([]), 7000);
    return () => clearTimeout(t);
  }, [flash]);

  const counts = { beats: view?.beats.length ?? 0, shots: view?.shotList.length ?? 0 };
  const onVoice = async (text: string) => {
    if (!view) {
      const intent = inferScriptIntent(text, counts);
      return void write(intent.kind === "rewrite" ? { lang: intent.lang ?? lang, durationS: intent.durationS ?? durationS } : { lang, durationS });
    }
    const intent = inferScriptIntent(text, counts);
    if (intent.kind === "rewrite") return void write({ lang: intent.lang ?? view.lang, durationS: intent.durationS ?? view.durationS });
    await runVoiceEdit(text);
  };

  const chips = useMemo(() => (view ? ["Hook aur punchy, caption chhota karo", "Price ₹4,000 kar do poori script mein", "English version bhi do"] : ["Iska script likho, 30 second, Hinglish mein"]), [view]);
  useRegisterVoiceTarget({
    placeholder: view ? (selected ? `${targetLabel(parsePart(selected))} selected — say what to change` : "Say what to change, anywhere in the script") : "Say “iska script likho”",
    typePlaceholder: view ? "e.g. “hook punchy karo aur caption chhota”" : "e.g. “30 second ka script, Hinglish mein”",
    suggestions: chips,
    busy: busy !== null,
    busyText: busy ?? "Working…",
    onSubmit: onVoice,
  });

  // Selecting text inside a part selects that part, so "make it punchier" knows what to change.
  const onMouseUp = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const el = (sel.anchorNode instanceof Element ? sel.anchorNode : sel.anchorNode?.parentElement)?.closest<HTMLElement>("[data-part]");
    if (el?.dataset.part) setSelected(el.dataset.part);
  };

  const undo = async () => {
    const back = change?.versionBefore ?? multi?.versionBefore;
    if (!view || back === undefined) return;
    const r = await restoreScriptVersion(view.id, back);
    if (!r.ok) return setNote({ text: r.error, bad: true });
    setLocal(r.view); setChange(null); setMulti(null); setFlash([]);
    setNote({ text: change ? `Undone — back to how the ${change.label.toLowerCase()} was.` : "Undone — the script is back as it was." });
  };
  const pick = async (option: string) => {
    if (!view || !change) return;
    const r = await setScriptPart(view.id, parsePart(change.editKey), option);
    if (!r.ok) return setNote({ text: r.error, bad: true });
    setLocal(r.view); setChange({ ...change, applied: option }); setMore(false);
  };
  const saveByHand = async () => {
    if (!view || !editing) return;
    const r = await setScriptPart(view.id, parsePart(editing.key), editing.text);
    if (!r.ok) return setNote({ text: r.error, bad: true });
    setLocal(r.view); setEditing(null); setChange(null);
  };
  const restore = async (v: number) => {
    if (!view) return;
    const r = await restoreScriptVersion(view.id, v);
    if (!r.ok) return toast.error(r.error);
    setLocal(r.view); setChange(null); setLang(r.view.lang); setDurationS(r.view.durationS);
    toast.success(`Restored v${v} as v${r.view.version}`);
  };

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="flex items-center gap-1 text-sm text-muted-foreground"><Link href="/ideas" className="hover:text-ink hover:underline">Ideas</Link><ChevronRight className="size-3.5" /><span>{view ? "Scripting" : "New script"}</span></p>
        <h1 className="truncate text-2xl font-bold tracking-tight text-ink">{idea.title}</h1>
      </div>
      {view && (
        <div className="flex flex-wrap items-center gap-2">
          <Segment label="Language" value={view.lang} options={LANGS.map((l) => ({ id: l, label: LANG_LABELS[l] }))} onChange={(v) => v !== view.lang && setPending({ lang: v as Lang, durationS: view.durationS })} disabled={!!busy} />
          <select aria-label="Length" value={view.durationS} onChange={(e) => Number(e.target.value) !== view.durationS && setPending({ lang: view.lang, durationS: Number(e.target.value) })} disabled={!!busy} className="h-9 rounded-lg border border-border bg-white px-2.5 text-sm font-medium">
            {DURATIONS.map((d) => <option key={d} value={d}>{d} s</option>)}
          </select>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><button className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-sm font-medium hover:bg-accent"><History className="size-4" />v{view.version} · history</button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuLabel>Versions — tap to restore</DropdownMenuLabel>
              {view.versions.map((v) => (
                <DropdownMenuItem key={v.version} disabled={v.version === view.version} onSelect={() => void restore(v.version)}>
                  <span className="w-7 font-semibold tabular-nums">v{v.version}</span><span className="flex-1 truncate text-muted-foreground">{v.change || "Edited"}</span>{v.version === view.version && <Check className="size-4" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <button onClick={() => { void navigator.clipboard?.writeText(scriptToText(view)); toast.success("Script copied"); }} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-sm font-medium hover:bg-accent"><Copy className="size-4" />Copy all</button>
          <button onClick={() => startTransition(async () => { const r = await setScriptStatus(view.id, view.status === "ready" ? "draft" : "ready"); if (r.ok) setLocal(r.view); else toast.error(r.error); })} aria-pressed={view.status === "ready"} className={cn("inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold", view.status === "ready" ? "bg-lime text-ink" : "bg-ink text-white")}><Check className="size-4" />{view.status === "ready" ? "Ready to shoot" : "Mark ready"}</button>
        </div>
      )}
    </div>
  );

  if (!view) {
    return (
      <div className="mx-auto max-w-[1100px] pb-56">
        {header}
        {note && <p role="status" className={cn("mt-3 rounded-xl px-4 py-3 text-sm", note.bad ? "bg-destructive-soft text-destructive" : "bg-ink text-white")}>{note.text}</p>}
        <Setup idea={idea} lang={lang} setLang={setLang} durationS={durationS} setDurationS={setDurationS} busy={!!busy} onWrite={() => void write({ lang, durationS })} />
      </div>
    );
  }

  const first = view.beats[0];
  return (
    <EditorCtx.Provider value={{ view, selected, setSelected, editing, setEditing, change, setChange, more, setMore, undo, pick, saveByHand, flash }}>
    <div ref={root} onMouseUp={onMouseUp} className="mx-auto max-w-[2200px] pb-56">
      <div className="sticky top-0 z-20 -mx-2 bg-canvas/95 px-2 pb-3 pt-1 backdrop-blur">{header}</div>

      {pending && (
        <div role="alertdialog" aria-label="Rewrite the script" className="mt-1 flex flex-wrap items-center gap-3 rounded-xl bg-orange-soft px-4 py-3 text-sm text-ink">
          <span className="flex-1">Rewrite as <strong>{LANG_LABELS[pending.lang]}, {pending.durationS} s</strong>? Your current version stays in history.</span>
          <button onClick={() => setPending(null)} className="text-muted-foreground">Cancel</button>
          <button onClick={() => void write(pending)} className="rounded-md bg-ink px-3 py-1.5 font-semibold text-white">Rewrite</button>
        </div>
      )}
      {multi && (
        <div role="status" aria-live="polite" className="mt-3 rounded-xl bg-lime-soft p-4 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <p className="flex-1 font-medium text-ink">{multi.understood || `Changed ${multi.changes.length} parts.`}</p>
            <button onClick={() => { setMulti(null); setFlash([]); }} className="rounded-md bg-ink px-3 py-1.5 text-xs font-semibold text-white">Keep</button>
            <button onClick={() => void undo()} className="inline-flex items-center gap-1 rounded-md border border-border bg-white px-3 py-1.5 text-xs font-semibold"><Undo2 className="size-3" />Undo all</button>
          </div>
          <p className="mt-1.5 flex flex-wrap gap-1.5 text-xs text-muted-foreground">Changed: {multi.changes.map((c) => <span key={c.key} className="rounded bg-white px-1.5 py-0.5 font-medium text-ink">{c.label}</span>)}</p>
          <details className="mt-2">
            <summary className="cursor-pointer text-xs font-semibold text-ink">See what changed</summary>
            <ul className="mt-2 space-y-2">
              {multi.changes.map((c) => (
                <li key={c.key} className="rounded-lg bg-white p-2.5 text-[13px]">
                  <p className="font-semibold text-ink">{c.label}</p>
                  <p className="text-muted-foreground line-through decoration-muted-foreground/40">{c.before || "—"}</p>
                  <p className="text-ink">{c.after}</p>
                </li>
              ))}
            </ul>
          </details>
        </div>
      )}
      {(note || busy) && (
        <p role="status" aria-live="polite" className={cn("mt-3 flex items-center gap-2 rounded-xl px-4 py-3 text-sm", note?.bad && !busy ? "bg-destructive-soft text-destructive" : "bg-ink text-white")}>
          {busy ? <><Loader2 className="size-4 animate-spin" />{busy}</> : note?.text}
        </p>
      )}

      <div className={cn("mt-3 grid gap-4 lg:grid-cols-[1fr_340px]", busy && "pointer-events-none opacity-60")}>
        <div className="min-w-0 space-y-4">
          <section className="surface p-5">
            <Part id="hook" label={`Hook · ${first.from}–${first.to} s`} className="-m-2 p-2">
              <div className="flex items-start gap-3 pr-8">
                <p className="flex-1 text-[22px] font-bold leading-snug tracking-tight text-ink">“{view.hook}”</p>
                <button aria-label={hookSaved ?? view.hookSaved ? "Hook saved" : "Save this hook"} aria-pressed={hookSaved ?? view.hookSaved} onClick={(e) => { e.stopPropagation(); startTransition(async () => { const r = await saveHook(view.hook, idea.id); if (r.ok) { setHookSaved(true); toast.success(r.saved ? "Hook saved to your shelf" : "Already saved"); } }); }} className="mt-1 text-muted-foreground hover:text-ink">
                  {hookSaved ?? view.hookSaved ? <BookmarkCheck className="size-5 text-violet" /> : <Bookmark className="size-5" />}
                </button>
              </div>
            </Part>
          </section>

          <section className="surface p-5">
            <h2 className="mb-3 text-xs font-bold uppercase tracking-wide text-muted-foreground">Beats · {wordCount(view.beats.map((b) => b.say).join(" "))} spoken words</h2>
            <ol className="space-y-2">
              {view.beats.map((b, i) => (
                <li key={i}>
                  <Part id={`beat:${i}`} className="grid gap-x-4 gap-y-1 rounded-xl border border-border p-3 md:grid-cols-[80px_1fr_220px]">
                    <p className="text-sm font-semibold tabular-nums text-ink">{b.from}–{b.to} s</p>
                    <div className="pr-6"><p className="text-xs font-semibold text-muted-foreground">Say</p><p className="text-[15px] leading-snug text-ink">{b.say}</p>{pace(b.say, b.to - b.from) === "fast" && <p className="mt-1 text-xs font-medium text-[#b4600f]">A lot to say in {b.to - b.from} s — try “chhota karo”</p>}</div>
                    <div><p className="text-xs font-semibold text-muted-foreground">On screen</p><p className="text-sm text-ink">{b.onScreen || "—"}</p></div>
                  </Part>
                </li>
              ))}
            </ol>
          </section>

          <div className="grid gap-4 md:grid-cols-2">
            <section className="surface p-5"><Part id="caption" label="Caption" className="-m-2 p-2"><p className="whitespace-pre-wrap pr-6 text-[15px] leading-relaxed text-ink">{view.caption}</p></Part></section>
            <section className="surface space-y-4 p-5">
              <Part id="keywords" label="Keywords" className="-m-2 p-2"><div className="flex flex-wrap gap-1.5 pr-6">{view.keywords.map((k) => <span key={k} className="rounded-full bg-muted px-2.5 py-1 text-sm text-ink">{k}</span>)}</div></Part>
              <Part id="hashtags" label="Hashtags" className="-m-2 p-2"><div className="flex flex-wrap gap-1.5 pr-6">{view.hashtags.map((h) => <span key={h} className="rounded-full bg-sky-soft px-2.5 py-1 text-sm text-sky">{h}</span>)}</div></Part>
            </section>
          </div>
        </div>

        <aside className="space-y-4">
          <section className="surface p-5">
            <h2 className="mb-3 font-semibold text-ink">Shot list</h2>
            <ol className="space-y-2">
              {view.shotList.map((s, i) => (
                <li key={i}><Part id={`shot:${i}`} className="flex gap-3 rounded-lg p-1.5"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-bold text-ink">{i + 1}</span><span className="pr-6 text-sm leading-snug text-ink">{s}</span></Part></li>
              ))}
            </ol>
          </section>
          <section className="surface p-5">
            <h2 className="mb-2 font-semibold text-ink">Why this should work</h2>
            {view.why.points.length ? (
              <ul className="space-y-2 text-sm leading-relaxed text-ink">{view.why.points.map((p, i) => <li key={i} className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-violet" />{p}</li>)}</ul>
            ) : <p className="text-sm text-muted-foreground">Nothing from your page backs this up yet.</p>}
            {view.why.sources.length > 0 && <p className="mt-3 flex flex-wrap gap-1.5 text-xs text-muted-foreground">From your data: {view.why.sources.map((s) => <span key={s} className="rounded bg-violet-soft px-1.5 py-0.5 font-medium text-violet">{s}</span>)}</p>}
          </section>
          <section className="surface p-5">
            <h2 className="mb-2 font-semibold text-ink">Schedule</h2>
            <p className="text-sm text-muted-foreground">{bestWindow ? <>Your best window: <span className="font-medium text-ink">{bestWindow}</span></> : "Not enough posts yet to suggest a time."}</p>
            <button disabled title="Calendar is coming soon" className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-border text-sm font-medium text-muted-foreground opacity-70"><CalendarDays className="size-4" />Add to calendar · soon</button>
          </section>
        </aside>
      </div>
    </div>
    </EditorCtx.Provider>
  );
}
