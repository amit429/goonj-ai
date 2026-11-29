"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Fades up into place. Give each item in a row a growing `index` for a gentle stagger. */
export function Rise({ children, index = 0, className }: { children: React.ReactNode; index?: number; className?: string }) {
  return (
    <motion.div
      className={cn(className)}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE, delay: Math.min(index, 8) * 0.05 }}
    >
      {children}
    </motion.div>
  );
}

/** Slides in from the right: for a panel that opens beside the page. */
export function SlideIn({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div className={cn(className)} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.28, ease: EASE }}>
      {children}
    </motion.div>
  );
}
