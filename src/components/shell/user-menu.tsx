"use client";

import { useTransition } from "react";
import { ChevronsUpDown, Languages, Loader2, LogOut } from "lucide-react";
import { signOutAction } from "@/actions/auth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LanguageItems } from "@/components/language/language-picker";
import { useLanguage } from "@/components/language/language-provider";
import { initialsOf } from "@/lib/format";
import { cn } from "@/lib/utils";

export type ShellUser = {
  name: string;
  email: string;
  isDemo: boolean;
};

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-lime via-lime/70 to-violet/60 text-sm font-semibold text-ink",
        className,
      )}
    >
      {initialsOf(name)}
    </span>
  );
}

/** Profile card at the top of the sidebar; opens the account menu. */
export function UserMenu({ user, compact = false }: { user: ShellUser; compact?: boolean }) {
  const [signingOut, startSignOut] = useTransition();
  const { language } = useLanguage();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex w-full items-center gap-3 rounded-2xl border border-border bg-white p-2.5 text-left transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ink/20",
          compact && "w-auto border-0 bg-transparent p-0 hover:bg-transparent",
        )}
        aria-label="Account menu"
      >
        <Avatar name={user.name} className={compact ? "size-9" : undefined} />
        {!compact && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink">{user.name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {user.isDemo ? "Sample creator · demo" : user.email}
              </span>
            </span>
            <ChevronsUpDown className="size-4 text-muted-foreground" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side={compact ? "bottom" : "top"} className="w-60">
        <DropdownMenuLabel className="font-normal">
          <span className="block text-sm font-semibold">{user.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <Languages />
            <span className="flex-1">Language</span>
            <span className="text-xs text-muted-foreground">{language.label}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="max-h-[60vh] w-60 overflow-y-auto">
            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Goonj listens, cleans up and answers in this language</DropdownMenuLabel>
            <LanguageItems />
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={signingOut}
          onSelect={() => startSignOut(() => signOutAction())}
        >
          {signingOut ? <Loader2 className="animate-spin" /> : <LogOut />}
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
