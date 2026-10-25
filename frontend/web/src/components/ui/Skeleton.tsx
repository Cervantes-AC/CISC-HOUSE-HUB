import { cn } from "@/lib/utils";

/**
 * Shimmer placeholder for pending queries.
 *
 * The animation lives in the `.skeleton` class (`index.css`), which the global
 * reduced-motion block neutralises — so this never animates for users who ask
 * the OS not to.
 */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("skeleton rounded-lg", className)} />;
}
