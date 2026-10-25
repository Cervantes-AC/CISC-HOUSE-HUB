import { HOUSE_BRANDING, type HouseSlug } from "@/lib/branding";
import { cn } from "@/lib/utils";

interface HouseMarkProps {
  slug: HouseSlug;
  /** Sizing and text scale come from the caller; the mark owns shape + depth. */
  className?: string;
}

/**
 * Abstract house mark: the house token as a lit gradient, its monogram, and
 * the accent rule.
 *
 * The crest files are 200–600 KB each (JPEG art inside an `<svg>` shell), so
 * they are reserved for the places that show house identity at size — the
 * public hero banners and the houses showcase. At chip, row and card sizes this
 * mark is sharper, cheaper and still recognisably "that house".
 *
 * Always decorative: every place that renders it also renders the house name in
 * text, so it is hidden from assistive technology.
 */
export function HouseMark({ slug, className }: HouseMarkProps) {
  const brand = HOUSE_BRANDING[slug];

  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative isolate flex items-center justify-center overflow-hidden rounded-xl font-display font-semibold text-white",
        className,
      )}
      style={{
        backgroundImage: `linear-gradient(158deg, ${brand.colorVar} 0%, color-mix(in oklab, ${brand.colorVar} 62%, var(--ink-deep)) 100%)`,
      }}
    >
      <span className="absolute inset-x-0 top-0 h-px bg-white/35" />
      <span className="relative">{brand.monogram}</span>
      <span
        className="absolute inset-x-3 bottom-2 h-0.5 rounded-full opacity-80"
        style={{ backgroundColor: brand.accentVar }}
      />
    </div>
  );
}
