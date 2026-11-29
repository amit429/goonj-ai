"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { NAV_SECTIONS, type NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { UserMenu, type ShellUser } from "./user-menu";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavRow({ item, active, onNavigate }: { item: NavItem; active: boolean; onNavigate: (href: string) => void }) {
  const Icon = item.icon;
  const content = (
    <>
      <Icon className="size-[18px] shrink-0" strokeWidth={1.9} />
      <span className="flex-1 truncate">{item.label}</span>
      {!item.ready && (
        <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          Soon
        </span>
      )}
    </>
  );

  const base = "flex h-10 items-center gap-3 rounded-xl px-3 text-[15px] transition-colors [@media(max-height:960px)]:h-9";

  if (!item.ready) {
    return (
      <span
        aria-disabled="true"
        title={`${item.label} — coming soon`}
        className={cn(base, "cursor-not-allowed text-muted-foreground/70")}
      >
        {content}
      </span>
    );
  }

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      onClick={() => onNavigate(item.href)}
      className={cn(base, "relative", active ? "font-medium text-ink" : "text-ink/80 hover:bg-accent hover:text-ink")}
    >
      {active && <motion.span layoutId="nav-pill" aria-hidden className="absolute inset-0 rounded-xl bg-violet-soft" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
      <span className="relative z-10 flex flex-1 items-center gap-3">{content}</span>
    </Link>
  );
}

export function Sidebar({ user, diagnostics = false }: { user: ShellUser; diagnostics?: boolean }) {
  const pathname = usePathname();
  // The clicked page lights up at once; it stops counting when the address changes.
  const [clicked, setClicked] = useState<{ href: string; from: string } | null>(null);
  const current = clicked && clicked.from === pathname ? clicked.href : pathname;

  return (
    <aside className="surface sticky top-3 flex h-[calc(100dvh-1.5rem)] w-[260px] shrink-0 flex-col p-3">
      <div className="flex items-center justify-between px-2 pb-4 pt-1">
        <Link href="/home" aria-label="Goonj home">
          <Logo />
        </Link>
        <kbd className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">⌘K</kbd>
      </div>

      <nav aria-label="Workspace" className="flex-1 space-y-5 overflow-y-auto pr-1 [@media(max-height:960px)]:space-y-3.5">
        {NAV_SECTIONS.map((section) => ({ ...section, items: section.items.filter((i) => diagnostics || i.href !== "/diagnostics") })).map((section) => (
          <div key={section.title}>
            <p className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
              {section.title}
            </p>
            <ul className="space-y-0.5">
              {section.items.map((item) => (
                <li key={item.href}>
                  <NavRow item={item} active={isActive(current, item.href)} onNavigate={(href) => setClicked({ href, from: pathname })} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {/* Your account lives at the bottom, and its menu opens upward. */}
      <div className="mt-3 border-t border-border pt-3">
        <UserMenu user={user} />
      </div>
    </aside>
  );
}
