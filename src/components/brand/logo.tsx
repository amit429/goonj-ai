import { AudioLines } from "lucide-react";
import { cn } from "@/lib/utils";

type LogoProps = {
  /** "dark" for black backgrounds (lime mark), "light" for white ones (ink mark). */
  tone?: "light" | "dark";
  showWordmark?: boolean;
  className?: string;
};

export function Logo({ tone = "light", showWordmark = true, className }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        aria-hidden
        className={cn(
          "grid size-9 place-items-center rounded-xl",
          tone === "dark" ? "bg-lime text-ink" : "bg-ink text-lime",
        )}
      >
        <AudioLines className="size-5" strokeWidth={2.25} />
      </span>
      {showWordmark && (
        <span
          className={cn(
            "text-xl font-semibold tracking-tight",
            tone === "dark" ? "text-white" : "text-ink",
          )}
        >
          Goonj
        </span>
      )}
    </span>
  );
}
