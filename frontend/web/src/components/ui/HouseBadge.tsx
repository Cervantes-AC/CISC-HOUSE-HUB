import { houseBrand } from "@/lib/branding";
import { cn } from "@/lib/utils";

interface HouseBadgeProps {
  name: string;
  /** `houses.color_hex` when the API provides it; brand token otherwise. */
  colorHex?: string | null;
  className?: string;
}

/**
 * House chip: color dot plus the name in text, on that house's paper tint.
 *
 * The dot is decorative — the name is always present — so the color is never
 * the only carrier of the house's identity (logo-branding.md §3/§4). The wash
 * is derived from the approved primary; the hue itself is never altered.
 */
export function HouseBadge({ name, colorHex, className }: HouseBadgeProps) {
  const color = colorHex ?? houseBrand(name)?.colorVar ?? "var(--primary)";

  return (
    <span className={cn("mr-2 inline-flex items-center gap-2 whitespace-nowrap text-sm font-semibold last:mr-0", className)}>
      <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rotate-45" style={{ backgroundColor: color }} />
      {name}
    </span>
  );
}
