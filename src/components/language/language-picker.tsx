"use client";

import { Check, Languages } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLanguage } from "@/components/language/language-provider";
import { LANGUAGES } from "@/lib/language";
import { cn } from "@/lib/utils";

/** The language list as menu items: for the voice bar, the phone voice screen and the account menu. */
export function LanguageItems() {
  const { language, setLanguage } = useLanguage();
  return (
    <DropdownMenuRadioGroup value={language.id} onValueChange={setLanguage}>
      {LANGUAGES.map((l) => (
        <DropdownMenuRadioItem key={l.id} value={l.id}>
          <span className="flex-1">{l.label}</span>
          <span className="text-xs text-muted-foreground">{l.native}</span>
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}

/** A small button that shows the current language and opens the list. */
export function LanguageChip({ className, side = "top", dark = false, contentClassName }: { className?: string; side?: "top" | "bottom"; dark?: boolean; contentClassName?: string }) {
  const { language } = useLanguage();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Language: ${language.label}. Change`}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-lime/60",
          dark ? "text-white/70 hover:bg-white/10 hover:text-white" : "text-muted-foreground hover:bg-accent hover:text-ink",
          className,
        )}
      >
        <Languages className="size-3.5" />
        {language.label}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side={side} className={cn("max-h-[60vh] w-64 overflow-y-auto", contentClassName)}>
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Goonj listens, cleans up and answers in this language</DropdownMenuLabel>
        <LanguageItems />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** A full-width list for the phone menu sheet. */
export function LanguageList({ onPicked }: { onPicked?: () => void }) {
  const { language, setLanguage } = useLanguage();
  return (
    <ul className="space-y-1">
      {LANGUAGES.map((l) => (
        <li key={l.id}>
          <button
            onClick={() => { setLanguage(l.id); onPicked?.(); }}
            aria-pressed={language.id === l.id}
            className={cn("flex h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[16px] active:bg-accent", language.id === l.id ? "bg-lime-soft font-semibold text-ink" : "text-ink")}
          >
            <span className="flex-1">{l.label}</span>
            <span className="text-sm text-muted-foreground">{l.native}</span>
            {language.id === l.id && <Check className="size-4" />}
          </button>
        </li>
      ))}
    </ul>
  );
}
