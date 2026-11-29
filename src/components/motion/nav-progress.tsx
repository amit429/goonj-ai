"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";

/**
 * A thin bar across the top while a page or tab is loading. It starts the moment an internal
 * link is clicked, so the app answers instantly even when the server takes a moment, and
 * finishes when the address changes.
 */
function Bar() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const first = useRef(true);

  useEffect(() => {
    const clear = () => { if (timeout.current) clearTimeout(timeout.current); };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      clear();
      setDone(false);
      setRunning(true);
      timeout.current = setTimeout(() => setRunning(false), 10_000); // never leave it hanging
    };
    document.addEventListener("click", onClick, true);
    return () => { document.removeEventListener("click", onClick, true); clear(); };
  }, []);

  // The address changed: the navigation arrived.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (timeout.current) clearTimeout(timeout.current);
    setDone(true);
    const t = setTimeout(() => { setRunning(false); setDone(false); }, 320);
    return () => clearTimeout(t);
  }, [pathname, search]);

  return (
    <AnimatePresence>
      {running && (
        <motion.div
          key="bar"
          data-testid="nav-progress"
          aria-hidden
          className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px]"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.25 } }}
        >
          <motion.div
            className="h-full origin-left rounded-r-full bg-violet shadow-[0_0_10px_var(--violet)]"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: done ? 1 : 0.82 }}
            transition={done ? { duration: 0.2, ease: "easeOut" } : { duration: 6, ease: [0.1, 0.8, 0.2, 1] }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function NavProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}
