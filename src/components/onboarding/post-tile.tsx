import { cn } from "@/lib/utils";

/** Gradient stand-ins from the design, used when a post has no thumbnail. */
const GRADIENTS = [
  "from-violet to-ink",
  "from-orange to-ink",
  "from-sky to-ink",
  "from-[#8b7cf6] to-ink",
  "from-[#3b2a8c] to-ink",
  "from-[#c0267a] to-ink",
];

export function PostTile({
  index,
  thumbnailUrl,
  className,
  children,
}: {
  index: number;
  thumbnailUrl?: string | null;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("relative overflow-hidden rounded-xl bg-gradient-to-b", GRADIENTS[index % GRADIENTS.length], className)}>
      {thumbnailUrl && (
        // Instagram CDN images: plain <img>, no referrer (the CDN rejects some referrers).
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumbnailUrl} alt="" referrerPolicy="no-referrer" loading="lazy" className="absolute inset-0 size-full object-cover" />
      )}
      {children}
    </div>
  );
}
