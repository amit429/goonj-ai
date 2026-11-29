"use client";

import { useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { removeEvent, saveEvent } from "@/actions/calendar";
import { Sheet } from "@/components/ui/sheet";
import type { EventFields, EventKind } from "@/lib/calendar/types";
import { cn } from "@/lib/utils";

const KINDS: { id: EventKind; label: string }[] = [{ id: "post", label: "Post" }, { id: "shoot", label: "Shoot" }, { id: "other", label: "Other" }];
const FORMATS = ["Reel", "Story", "Carousel"];
const LENGTHS: [number, string][] = [[30, "30 min"], [60, "1 h"], [120, "2 h"], [180, "3 h"], [360, "Half day"], [600, "Full day"]];

const field = "h-12 w-full rounded-xl border border-border bg-white px-3.5 text-[16px] outline-none focus:border-ink";

/** Add something to the calendar, or change or remove what is there. */
export function EventSheet({ open, onClose, day, editing }: { open: boolean; onClose: () => void; day: string; editing: { id: string; fields: EventFields } | null }) {
  // The form starts fresh each time it opens (the parent keys it), so plain initial state is enough.
  const [f, setF] = useState<EventFields>(editing?.fields ?? { kind: "post", title: "", day, time: "19:00", durationMin: null, format: "Reel", location: "", note: "" });
  const [pending, start] = useTransition();
  const set = <K extends keyof EventFields>(k: K, v: EventFields[K]) => setF((x) => ({ ...x, [k]: v }));

  const save = () => start(async () => {
    const r = await saveEvent(editing?.id ?? null, f);
    if (r.ok) { toast.success(editing ? "Saved" : "Added to your calendar"); onClose(); } else toast.error(r.error);
  });
  const remove = () => start(async () => {
    if (!editing) return;
    const r = await removeEvent(editing.id);
    if (r.ok) { toast.success("Removed"); onClose(); } else toast.error(r.error);
  });

  return (
    <Sheet open={open} onClose={onClose} label={editing ? "Edit event" : "Add to calendar"} className="pb-[max(1rem,env(safe-area-inset-bottom))]">
      <form onSubmit={(e) => { e.preventDefault(); save(); }} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-3 pt-4">
          <h2 className="text-xl font-bold text-ink">{editing ? "Edit" : "Add to calendar"}</h2>
          <div role="tablist" aria-label="What is it" className="flex rounded-2xl bg-muted p-1">
            {KINDS.map((k) => (
              <button type="button" key={k.id} role="tab" aria-selected={f.kind === k.id} onClick={() => setF((x) => ({ ...x, kind: k.id, format: k.id === "post" ? x.format || "Reel" : "", time: x.time ?? (k.id === "shoot" ? "10:00" : "19:00"), durationMin: k.id === "shoot" ? x.durationMin ?? 120 : null }))} className={cn("flex-1 rounded-xl py-2.5 text-[15px] font-semibold", f.kind === k.id ? "bg-white text-ink shadow-sm" : "text-muted-foreground")}>{k.label}</button>
            ))}
          </div>
          <label className="block text-sm"><span className="mb-1.5 block font-medium text-ink">Name</span><input autoFocus={!editing} value={f.title} onChange={(e) => set("title", e.target.value)} placeholder={f.kind === "shoot" ? "Shoot: Goa myths B-roll" : f.kind === "post" ? "Goa series #2" : "Call with Rohan"} className={field} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm"><span className="mb-1.5 block font-medium text-ink">Day</span><input type="date" value={f.day} onChange={(e) => set("day", e.target.value)} className={field} /></label>
            <label className="block text-sm"><span className="mb-1.5 block font-medium text-ink">Time</span><input type="time" value={f.time ?? ""} onChange={(e) => set("time", e.target.value || null)} className={field} /></label>
          </div>
          {f.kind === "post" && (
            <div role="group" aria-label="Format" className="flex gap-2">{FORMATS.map((x) => <button type="button" key={x} aria-pressed={f.format === x} onClick={() => set("format", x)} className={cn("rounded-full border px-4 py-2 text-sm font-semibold", f.format === x ? "border-ink bg-ink text-white" : "border-border bg-white text-ink")}>{x}</button>)}</div>
          )}
          {f.kind === "shoot" && (
            <>
              <label className="block text-sm"><span className="mb-1.5 block font-medium text-ink">Where</span><input value={f.location} onChange={(e) => set("location", e.target.value)} placeholder="Baga beach" className={field} /></label>
              <div role="group" aria-label="How long" className="flex flex-wrap gap-2">{LENGTHS.map(([m, label]) => <button type="button" key={m} aria-pressed={f.durationMin === m} onClick={() => set("durationMin", m)} className={cn("rounded-full border px-3.5 py-2 text-sm font-semibold", f.durationMin === m ? "border-ink bg-ink text-white" : "border-border bg-white text-ink")}>{label}</button>)}</div>
            </>
          )}
          <label className="block text-sm"><span className="mb-1.5 block font-medium text-ink">Note <span className="font-normal text-muted-foreground">(optional)</span></span><input value={f.note} onChange={(e) => set("note", e.target.value)} placeholder="script ready, Hinglish" className={field} /></label>
        </div>
        <div className="flex gap-3 border-t border-border px-5 pt-3">
          {editing && <button type="button" onClick={remove} disabled={pending} aria-label="Remove from calendar" className="grid size-14 shrink-0 place-items-center rounded-2xl border border-border text-destructive"><Trash2 className="size-5" /></button>}
          <button type="submit" disabled={pending || !f.title.trim()} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-ink text-[16px] font-bold text-white disabled:opacity-40">{pending && <Loader2 className="size-4 animate-spin" />}{editing ? "Save" : "Add"}</button>
        </div>
      </form>
    </Sheet>
  );
}
