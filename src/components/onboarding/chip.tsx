"use client";

import { cn } from "@/lib/utils";

/** Toggle chip from the UI kit: black when selected, outlined otherwise. */
export function Chip({
  selected,
  onClick,
  children,
  className,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20",
        selected ? "border-ink bg-ink text-white" : "border-border bg-white text-ink hover:bg-accent",
        className,
      )}
    >
      {children}
    </button>
  );
}
