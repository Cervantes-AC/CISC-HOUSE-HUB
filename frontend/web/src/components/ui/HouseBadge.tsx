import { houseBrand } from "@/lib/branding";
import { cn } from "@/lib/utils";

interface HouseBadgeProps {
  name: string;
  /** `houses.color_hex` when the API provides it; brand token otherwise. */
  colorHex?: string | null;
  className?: string;
}

/**
 * House chip: color dot plus the name in text.
 *
 * The dot is decorative — the name is always present — so the color is never
 * the only carrier of the house's identity (logo-branding.md §3/§4).
 */
export function HouseBadge({ name, colorHex, className }: HouseBadgeProps) {
  const color = colorHex ?? houseBrand(name)?.colorVar ?? "var(--primary)";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card px-2.5 py-0.5 text-xs font-medium text-foreground",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="h-2 w-2 shrink-0 rounded-full ring-1 ring-black/5"
        style={{ backgroundColor: color }}
      />
      {name}
    </span>
  );
}
