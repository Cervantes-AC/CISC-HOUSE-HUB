import { cn } from "@/lib/utils";

interface HouseRibbonProps {
  className?: string;
  /** Height utility. The shells use the default; hero bands ask for more. */
  size?: string;
}

/**
 * The three houses, in the order they are always listed, as one bar.
 *
 * Purely decorative — this is a flag, not data: the houses are named in text
 * everywhere else in the product, so it is hidden from assistive technology.
 * Python's gold primary is too pale to hold its own next to the other two, so
 * that segment uses the approved accent instead.
 *
 * The root is a flex `<span>` rather than a `<div>` so the bar can sit inside
 * an eyebrow `<p>` without producing invalid nesting.
 */
export function HouseRibbon({ className, size = "h-1.5" }: HouseRibbonProps) {
  return (
    <span
      aria-hidden="true"
      className={cn("flex w-full shrink-0 overflow-hidden", size, className)}
    >
      <span className="h-full flex-1 bg-house-java" />
      <span className="h-full flex-1 bg-house-python-accent" />
      <span className="h-full flex-1 bg-house-perl" />
    </span>
  );
}
