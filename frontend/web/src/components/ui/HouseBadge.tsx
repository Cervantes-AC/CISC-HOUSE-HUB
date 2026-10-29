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
  const brand = houseBrand(name);
  const color = colorHex ?? brand?.colorVar ?? "var(--primary)";
  const wash = brand ? `${brand.lineClass} ${brand.washClass}` : "border-border bg-surface-2";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-2.5 py-0.5 text-xs font-medium text-foreground",
        wash,
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="h-2 w-2 shrink-0 rounded-full"
        style={{
          backgroundColor: color,
          boxShadow: `0 0 0 3px color-mix(in oklab, ${color} 18%, transparent)`,
        }}
      />
      {name}
    </span>
  );
}
