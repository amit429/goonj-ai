"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { useAsk } from "@/components/ask/ask-provider";
import { MobileMenuButton } from "@/components/mobile/menu-sheet";
import { startVoice } from "@/components/voice/voice-target";

/** The phone's greeting: your avatar (the menu), who and when, and a bell that jumps to what is new. */
export function PhoneHeader({ greeting, name, unread }: { greeting: string; name: string; unread: boolean }) {
  return (
    <header className="flex items-center gap-3 pt-1">
      <MobileMenuButton size="size-12" />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] text-muted-foreground">{greeting}</p>
        <p className="truncate text-[22px] font-bold leading-tight text-ink">{name}</p>
      </div>
      <a href="#for-you" aria-label={unread ? "What is new, there is something for you" : "What is new"} className="relative grid size-11 place-items-center rounded-2xl border border-border bg-white shadow-sm">
        <Bell className="size-5 text-ink" strokeWidth={1.9} />
        {unread && <span aria-hidden className="absolute right-2.5 top-2.5 size-2 rounded-full bg-orange ring-2 ring-white" />}
      </a>
    </header>
  );
}

const HOOKS_QUESTION = "Which hook styles worked best on my reels in the last 60 days?";

/** Four shortcuts that do something now: dump by voice, ask about hooks, plan the week, log a deal. */
export function QuickChips() {
  const ask = useAsk();
  const chip = "shrink-0 rounded-full border border-border bg-white px-5 py-2.5 text-[16px] font-medium text-ink shadow-sm transition-colors active:bg-accent";
  return (
    <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Quick actions">
      <button className={chip} onClick={() => startVoice("dump")}>Brain dump</button>
      <button className={chip} onClick={() => ask.send(HOOKS_QUESTION, { via: "typed" })}>Top hooks</button>
      <Link href="/calendar" className={chip}>Plan week</Link>
      <Link href="/deals" className={chip}>Log a deal</Link>
    </div>
  );
}
