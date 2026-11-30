"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ChevronLeft, ChevronRight, Languages, Loader2, LogOut } from "lucide-react";
import { signOutAction } from "@/actions/auth";
import { LanguageList } from "@/components/language/language-picker";
import { useLanguage } from "@/components/language/language-provider";
import { Sheet } from "@/components/ui/sheet";
import { Avatar } from "@/components/shell/user-menu";
import { useShell } from "@/components/shell/shell-context";
import { NAV_SECTIONS } from "@/lib/navigation";
import { cn } from "@/lib/utils";

/** Your avatar. Tap it for every section of Goonj and your account. */
export function MobileMenuButton({ className, size = "size-10" }: { className?: string; size?: string }) {
  const { user, diagnostics } = useShell();
  const [open, setOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const { language } = useLanguage();
  const [signingOut, startSignOut] = useTransition();

  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Open menu" aria-haspopup="dialog" className={cn("rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ink/20", className)}>
        <Avatar name={user.name} className={size} />
      </button>
      <Sheet open={open} onClose={() => { setOpen(false); setLangOpen(false); }} label="Menu" className="pb-[max(1rem,env(safe-area-inset-bottom))]">
        {langOpen ? (
          <>
            <div className="px-5 pb-2 pt-4">
              <button onClick={() => setLangOpen(false)} className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground active:text-ink"><ChevronLeft className="size-4" />Back</button>
              <p className="font-semibold text-ink">Language</p>
              <p className="text-sm text-muted-foreground">Goonj listens, cleans up what you say and answers in this language.</p>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-2"><LanguageList onPicked={() => setLangOpen(false)} /></div>
          </>
        ) : (
        <>
        <div className="flex items-center gap-3 px-5 pb-3 pt-4">
          <Avatar name={user.name} className="size-12" />
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{user.name}</p>
            <p className="truncate text-sm text-muted-foreground">{user.isDemo ? "Sample creator · demo" : user.email}</p>
          </div>
        </div>
        <nav aria-label="All sections" className="min-h-0 flex-1 overflow-y-auto px-3 pb-2">
          {NAV_SECTIONS.map((section) => (
            <div key={section.title} className="pt-3">
              <p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">{section.title}</p>
              <ul>
                {section.items.filter((i) => diagnostics || i.href !== "/diagnostics").map((item) => {
                  const Icon = item.icon;
                  const row = "flex h-12 items-center gap-3 rounded-xl px-3 text-[16px]";
                  return (
                    <li key={item.href}>
                      {item.ready ? (
                        <Link href={item.href} onClick={() => setOpen(false)} className={cn(row, "text-ink active:bg-accent")}><Icon className="size-5" strokeWidth={1.9} />{item.label}</Link>
                      ) : (
                        <span aria-disabled="true" className={cn(row, "text-muted-foreground/70")}><Icon className="size-5" strokeWidth={1.9} /><span className="flex-1">{item.label}</span><span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide">Soon</span></span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="border-t border-border px-3 pt-2">
          <button onClick={() => setLangOpen(true)} aria-haspopup="dialog" className="flex h-12 w-full items-center gap-3 rounded-xl px-3 text-[16px] text-ink active:bg-accent">
            <Languages className="size-5" strokeWidth={1.9} /><span className="flex-1 text-left">Language</span><span className="text-sm text-muted-foreground">{language.label}</span><ChevronRight className="size-4 text-muted-foreground" />
          </button>
          <button onClick={() => startSignOut(() => signOutAction())} disabled={signingOut} className="flex h-12 w-full items-center gap-3 rounded-xl px-3 text-[16px] text-ink active:bg-accent">
            {signingOut ? <Loader2 className="size-5 animate-spin" /> : <LogOut className="size-5" strokeWidth={1.9} />}Sign out
          </button>
        </div>
        </>
        )}
      </Sheet>
    </>
  );
}
