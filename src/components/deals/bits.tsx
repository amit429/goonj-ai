import { avatarColor, initialsOf } from "@/lib/deals/display";
import { cn } from "@/lib/utils";

/** A brand's initials on its own colour, like the design's tiles. */
export function BrandAvatar({ brand, className }: { brand: string; className?: string }) {
  return <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-lg text-xs font-bold text-white", avatarColor(brand), className ?? "size-8")}>{initialsOf(brand)}</span>;
}

export function Empty({ art, title, body, children }: { art: React.ReactNode; title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      {art}
      <p className="mt-3 text-lg font-semibold text-ink">{title}</p>
      <p className="mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">{body}</p>
      {children}
    </div>
  );
}
