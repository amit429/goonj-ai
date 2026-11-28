"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { MOBILE_TABS } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { UserMenu, type ShellUser } from "./user-menu";

/** Phone top bar: logo and account. Home has its own greeting header instead. */
export function MobileHeader({ user }: { user: ShellUser }) {
  const pathname = usePathname();
  if (pathname === "/home") return null;
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between bg-canvas/90 px-4 py-3 backdrop-blur lg:hidden">
      <Link href="/home" aria-label="Goonj home">
        <Logo />
      </Link>
      <UserMenu user={user} compact />
    </header>
  );
}

/** Phone bottom tabs (Home, Insights, Calendar, Deals), from the mobile design. */
export function MobileTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          const className = cn(
            "flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium",
            active ? "text-ink" : "text-muted-foreground",
            !tab.ready && "opacity-45",
          );
          const body = (
            <>
              <Icon className="size-5" strokeWidth={active ? 2.25 : 1.9} />
              {tab.label === "Brand deals" ? "Deals" : tab.label}
            </>
          );
          return (
            <li key={tab.href}>
              {tab.ready ? (
                <Link href={tab.href} className={className} aria-current={active ? "page" : undefined}>
                  {body}
                </Link>
              ) : (
                <span className={className} aria-disabled="true" title="Coming soon">
                  {body}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
