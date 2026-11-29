import { cn } from "@/lib/utils";

/** A loading placeholder block. Size it with classes: <Skeleton className="h-4 w-32" />. */
export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div aria-hidden className={cn("skeleton", className)} {...props} />;
}
