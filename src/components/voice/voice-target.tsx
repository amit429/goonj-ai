"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";

/**
 * Lets a page take over the black voice bar: what it says, its suggestion
 * chips, and where the words go. Pages that register nothing keep the default
 * (everything spoken becomes an Ask question).
 */
export type VoiceTarget = {
  /** Resting text, e.g. "Talk to your board". */
  placeholder: string;
  typePlaceholder: string;
  suggestions: string[];
  busy: boolean;
  busyText: string;
  /** Receives the cleaned words, spoken or typed. */
  onSubmit: (text: string) => void | Promise<void>;
};

type Ctx = { target: VoiceTarget | null; setTarget: (t: VoiceTarget | null) => void };
const VoiceTargetContext = createContext<Ctx>({ target: null, setTarget: () => {} });

export function VoiceTargetProvider({ children }: { children: React.ReactNode }) {
  const [target, setTarget] = useState<VoiceTarget | null>(null);
  const value = useMemo(() => ({ target, setTarget }), [target]);
  return <VoiceTargetContext.Provider value={value}>{children}</VoiceTargetContext.Provider>;
}

export const useVoiceTarget = () => useContext(VoiceTargetContext).target;

/** The page's own voice behaviour, for as long as it is on screen. */
export function useRegisterVoiceTarget(config: Omit<VoiceTarget, "onSubmit"> & { onSubmit: VoiceTarget["onSubmit"] }) {
  const { setTarget } = useContext(VoiceTargetContext);
  const submit = useRef(config.onSubmit);
  useEffect(() => {
    submit.current = config.onSubmit;
  });
  const { placeholder, typePlaceholder, busy, busyText } = config;
  const suggestions = config.suggestions.join("\u0000");
  useEffect(() => {
    setTarget({ placeholder, typePlaceholder, busy, busyText, suggestions: suggestions ? suggestions.split("\u0000") : [], onSubmit: (t) => submit.current(t) });
  }, [placeholder, typePlaceholder, busy, busyText, suggestions, setTarget]);
  useEffect(() => () => setTarget(null), [setTarget]);
}

/** Other buttons (like "Speak an idea") can ask the bar to start listening. */
export const START_VOICE_EVENT = "goonj:voice:start";
export const startVoice = (mode?: "auto" | "ask" | "dump") => window.dispatchEvent(new CustomEvent(START_VOICE_EVENT, { detail: { mode } }));
