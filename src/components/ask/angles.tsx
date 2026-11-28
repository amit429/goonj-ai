"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setAngleStatus } from "@/actions/ask";
import type { Angle } from "@/lib/ask/blocks";
import { cn } from "@/lib/utils";

export function Angles({ items, messageId }: { items: Angle[]; messageId: string | null }) {
  const router = useRouter();
  const [state, setState] = useState(items);
  const [, start] = useTransition();
  const set = (id: string, status: Angle["status"]) => {
    if (!messageId) return;
    setState((s) => s.map((a) => (a.id === id ? { ...a, status } : a)));
    start(async () => {
      await setAngleStatus(messageId, id, status);
      router.refresh(); // the "Kept so far" panel reads the saved angles
    });
  };
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-ink">Angles, from safest to boldest</p>
      <ol className="space-y-3">
        {state.map((a, i) => (
          <li key={a.id} className={cn("flex gap-3 rounded-xl border p-4", a.status === "kept" ? "border-ink bg-lime-soft/40" : a.status === "dropped" ? "border-border opacity-50" : "border-border")}>
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-bold text-ink">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">{a.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink/80">{a.description}</p>
              {a.tags.length > 0 && <p className="mt-1.5 text-xs text-muted-foreground">{a.tags.join(" · ")}</p>}
            </div>
            <div className="flex shrink-0 items-start gap-1.5">
              <button type="button" onClick={() => set(a.id, a.status === "kept" ? "open" : "kept")} aria-pressed={a.status === "kept"} className={cn("rounded-lg border px-3 py-1.5 text-sm font-medium", a.status === "kept" ? "border-ink bg-ink text-white" : "border-border hover:bg-accent")}>Keep</button>
              <button type="button" onClick={() => set(a.id, a.status === "dropped" ? "open" : "dropped")} aria-pressed={a.status === "dropped"} className="rounded-lg border border-border px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent">Drop</button>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
