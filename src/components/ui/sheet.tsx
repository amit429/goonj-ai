"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * A panel that slides up from the bottom of a phone screen. `tall` makes it fill the screen.
 * Closes on the backdrop, Esc, or a downward flick; locks the page behind it while open.
 */
export function Sheet({
  open,
  onClose,
  label,
  tall = false,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  tall?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);

  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        // While it slides away it must not catch clicks meant for the page underneath.
        <motion.div className="fixed inset-0 z-[70] flex items-end justify-center lg:items-center" exit={{ pointerEvents: "none" }} transition={{ duration: 0 }}>
          <motion.div
            aria-hidden
            className="absolute inset-0 bg-ink/45"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            tabIndex={-1}
            className={cn("relative flex w-full flex-col rounded-t-[28px] bg-white shadow-2xl outline-none lg:max-w-lg lg:rounded-[28px]", tall ? "h-[calc(100dvh-24px)]" : "max-h-[88dvh]", className)}
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
            transition={{ duration: 0.32, ease: EASE }}
            drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.5 }}
            onDragEnd={(_, info) => { if (info.offset.y > 110 || info.velocity.y > 600) onClose(); }}
          >
            <span aria-hidden className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-border" />
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
