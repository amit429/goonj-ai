"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mic } from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/brand/logo";
import { MobileMenuButton } from "@/components/mobile/menu-sheet";
import { startVoice } from "@/components/voice/voice-target";
import { MOBILE_TABS, type NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";

/** Pages that draw their own phone header (the design puts the title, and a button, in the page). */
const OWN_HEADER = ["/home", "/calendar", "/deals"];

/** Phone top bar: logo and your avatar (which opens the menu). Pages with their own header skip it. */
export function MobileHeader() {
  const pathname = usePathname();
  if (OWN_HEADER.includes(pathname)) return null;
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between bg-canvas/90 px-4 py-3 backdrop-blur lg:hidden print:hidden">
      <Link href="/home" aria-label="Goonj home"><Logo /></Link>
      <MobileMenuButton size="size-9" />
    </header>
  );
}

function Tab({ tab, active }: { tab: NavItem; active: boolean }) {
  const Icon = tab.icon;
  const cls = cn("relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors", active ? "text-ink" : "text-muted-foreground");
  const body = (
    <>
      <Icon className="size-[22px]" strokeWidth={active ? 2.3 : 1.8} />
      {tab.label === "Brand deals" ? "Deals" : tab.label}
    </>
  );
  if (tab.ready) return <Link href={tab.href} className={cls} aria-current={active ? "page" : undefined}>{body}</Link>;
  return <button type="button" onClick={() => toast(`${tab.label} is coming soon`)} className={cn(cls, "opacity-50")}>{body}</button>;
}

/** Phone bottom bar from the design: Home, Insights, the big mic, Calendar, Deals. */
export function MobileTabs() {
  const pathname = usePathname();
  const [home, insights, calendar, deals] = MOBILE_TABS;
  const is = (t: NavItem) => pathname === t.href || pathname.startsWith(`${t.href}/`);

  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden print:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-5">
        <li><Tab tab={home} active={is(home)} /></li>
        <li><Tab tab={insights} active={is(insights)} /></li>
        <li className="relative">
          <button
            type="button"
            onClick={() => startVoice()}
            aria-label="Talk to Goonj"
            className="absolute left-1/2 top-0 grid size-[68px] -translate-x-1/2 -translate-y-6 place-items-center rounded-full bg-ink text-lime shadow-[0_8px_24px_rgb(11_11_15/0.3)] ring-[6px] ring-white transition-transform active:scale-95"
          >
            <Mic className="size-7" strokeWidth={2} />
          </button>
        </li>
        <li><Tab tab={calendar} active={is(calendar)} /></li>
        <li><Tab tab={deals} active={is(deals)} /></li>
      </ul>
    </nav>
  );
}
