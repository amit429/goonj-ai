"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(max-width: 1023px)";
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/** True on a phone or small tablet (below 1024px). The server renders the laptop layout. */
export function useIsPhone() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
}
