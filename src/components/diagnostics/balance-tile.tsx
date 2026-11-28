"use client";

import { useState, useTransition } from "react";
import { checkHikerBalance } from "@/actions/diagnostics";

export function BalanceTile() {
  const [state, setState] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="rounded-xl bg-muted/70 px-4 py-3">
      <p className="text-xs text-muted-foreground">HikerAPI requests left</p>
      <p className="mt-0.5 text-xl font-bold tabular-nums text-ink">{state ?? "—"}</p>
      <button onClick={() => start(async () => { const r = await checkHikerBalance(); setState(r.ok ? r.requests.toLocaleString("en-IN") : r.error); })} disabled={pending} className="text-xs font-semibold text-violet hover:underline disabled:opacity-60">{pending ? "Checking…" : "Check now (free)"}</button>
    </div>
  );
}
