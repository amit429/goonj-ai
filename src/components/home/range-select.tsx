"use client";

import { usePathname, useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { DEFAULT_RANGE } from "@/lib/insights/home-stats";

const OPTIONS = [7, 30, 90] as const;

/** "Last 7 days ▾" — the period for the stat cards, kept in the URL (?range=30). */
export function RangeSelect({ value }: { value: number }) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="h-10 rounded-xl bg-white">
          Last {value} days <ChevronDown className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          value={String(value)}
          onValueChange={(v) => router.push(v === String(DEFAULT_RANGE) ? pathname : `${pathname}?range=${v}`)}
        >
          {OPTIONS.map((days) => (
            <DropdownMenuRadioItem key={days} value={String(days)}>
              Last {days} days
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
