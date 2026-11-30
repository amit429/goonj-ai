"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { toast } from "sonner";
import { setLanguageAction } from "@/actions/account";
import { languageOf, type Language } from "@/lib/language";

type Ctx = { language: Language; setLanguage: (id: string) => void };
const LanguageCtx = createContext<Ctx | null>(null);

/** The language Goonj listens in and answers in. Changes show at once and are saved in the background. */
export function LanguageProvider({ initial, children }: { initial: string; children: React.ReactNode }) {
  const [id, setId] = useState(initial);
  const setLanguage = useCallback((next: string) => {
    const prev = id;
    if (next === prev) return;
    setId(next);
    setLanguageAction(next)
      .then((r) => { if (!r.ok) throw new Error(); })
      .catch(() => { setId(prev); toast.error("Couldn't save that language. Try again."); });
  }, [id]);
  const value = useMemo(() => ({ language: languageOf(id), setLanguage }), [id, setLanguage]);
  return <LanguageCtx.Provider value={value}>{children}</LanguageCtx.Provider>;
}

/** Null outside the workspace (sign-in, onboarding), where the default applies. */
export const useOptionalLanguage = () => useContext(LanguageCtx);

export function useLanguage(): Ctx {
  const v = useContext(LanguageCtx);
  if (!v) throw new Error("useLanguage must be used inside LanguageProvider");
  return v;
}
