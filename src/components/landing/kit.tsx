"use client";

import { useEffect, useRef, useState } from "react";
import { animate, motion, useInView } from "motion/react";
import { cn } from "@/lib/utils";

export const EASE = [0.22, 1, 0.36, 1] as const;

/** Words arrive one by one, out of a blur. The headline style of the whole page. */
export function BlurText({ text, className, delay = 0, as: Tag = "span" }: { text: string; className?: string; delay?: number; as?: "span" | "h1" | "h2" | "p" }) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, margin: "-10% 0px" });
  const words = text.split(" ");
  return (
    <Tag ref={ref as never} className={className} aria-label={text}>
      {words.map((w, i) => (
        <motion.span
          key={i}
          aria-hidden
          className="inline-block whitespace-pre"
          initial={{ opacity: 0, y: 18, filter: "blur(12px)" }}
          animate={inView ? { opacity: 1, y: 0, filter: "blur(0px)" } : undefined}
          transition={{ duration: 0.7, ease: EASE, delay: delay + i * 0.07 }}
        >
          {w}
          {i < words.length - 1 ? " " : ""}
        </motion.span>
      ))}
    </Tag>
  );
}

/** Fades and lifts into place when scrolled into view. */
export function Reveal({ children, className, delay = 0, y = 28 }: { children: React.ReactNode; className?: string; delay?: number; y?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y, filter: "blur(6px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-12% 0px" }}
      transition={{ duration: 0.8, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

/** The small rounded label above every section title. */
export function Pill({ children, dark = false, className }: { children: React.ReactNode; dark?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium shadow-[0_6px_20px_-8px_rgb(11_11_15/0.35)]", dark ? "bg-white/10 text-white ring-1 ring-white/15" : "bg-white text-ink/70 ring-1 ring-border", className)}>
      {children}
    </span>
  );
}

const TILE: Record<string, string> = {
  lime: "from-[#e8fca8] to-[#bfe64a] text-ink",
  violet: "from-[#8c78e0] to-[#5b43c0] text-white",
  orange: "from-[#f8b77a] to-[#e9802a] text-white",
  sky: "from-[#3bbad6] to-[#067a96] text-white",
  ink: "from-[#2a2b33] to-[#0b0b0f] text-lime",
  white: "from-white to-[#eceef2] text-ink",
};

/** A glossy app-icon tile, like a 3D key: gradient, soft top highlight, deep shadow. */
export function Tile({ tone = "white", size = 64, className, children }: { tone?: keyof typeof TILE; size?: number; className?: string; children: React.ReactNode }) {
  return (
    <span
      className={cn("relative grid place-items-center bg-gradient-to-b shadow-[0_18px_40px_-14px_rgb(11_11_15/0.45),inset_0_1px_0_rgb(255_255_255/0.6),inset_0_-3px_0_rgb(0_0_0/0.12)]", TILE[tone], className)}
      style={{ width: size, height: size, borderRadius: size * 0.28 }}
    >
      <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent" style={{ borderTopLeftRadius: "inherit", borderTopRightRadius: "inherit" }} />
      <span className="relative">{children}</span>
    </span>
  );
}

/** A number that counts up the first time it is seen. */
export function CountUp({ to, decimals = 0, prefix = "", suffix = "", className }: { to: number; decimals?: number; prefix?: string; suffix?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const c = animate(0, to, { duration: 1.6, ease: EASE, onUpdate: setV });
    return () => c.stop();
  }, [inView, to]);
  return <span ref={ref} className={className}>{prefix}{v.toFixed(decimals)}{suffix}</span>;
}

/** Bars that move like a voice. */
export function Wave({ bars = 14, className, color = "bg-lime", active = true }: { bars?: number; className?: string; color?: string; active?: boolean }) {
  return (
    <span aria-hidden className={cn("flex items-center gap-[3px]", className)}>
      {Array.from({ length: bars }, (_, i) => (
        <motion.span
          key={i}
          className={cn("w-[3px] rounded-full", color)}
          animate={active ? { height: ["30%", `${40 + ((i * 37) % 60)}%`, "35%", `${55 + ((i * 23) % 45)}%`, "30%"] } : { height: "30%" }}
          transition={{ duration: 1.1 + (i % 4) * 0.15, repeat: Infinity, ease: "easeInOut", delay: i * 0.05 }}
          style={{ height: "30%" }}
        />
      ))}
    </span>
  );
}

export function SectionHead({ pill, title, sub, dark = false, className }: { pill: string; title: string; sub?: string; dark?: boolean; className?: string }) {
  return (
    <div className={cn("mx-auto flex max-w-3xl flex-col items-center text-center", className)}>
      <Reveal><Pill dark={dark}>{pill}</Pill></Reveal>
      <BlurText as="h2" text={title} className={cn("mt-6 text-[36px] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-5xl lg:text-[60px]", dark ? "text-white" : "text-ink")} />
      {sub && <Reveal delay={0.15}><p className={cn("mt-5 text-lg leading-relaxed", dark ? "text-white/65" : "text-ink/60")}>{sub}</p></Reveal>}
    </div>
  );
}
