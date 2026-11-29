"use client";

import { createContext, useContext } from "react";
import type { ShellUser } from "./user-menu";

type Shell = { user: ShellUser; diagnostics: boolean };
const Ctx = createContext<Shell | null>(null);

/** Who is signed in and which developer tools are on, for any screen's menu button. */
export function ShellProvider({ value, children }: { value: Shell; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useShell(): Shell {
  const v = useContext(Ctx);
  if (!v) throw new Error("useShell must be used inside ShellProvider");
  return v;
}
