import { HOUSE_BRANDING, type HouseSlug } from "@/lib/branding";
import { cn } from "@/lib/utils";

interface HouseMarkProps {
  slug: HouseSlug;
  /** Sizing comes from the caller (`h-11 w-11`, `h-16 w-16`, …). */
  className?: string;
}

/**
 * The house crest, mounted on the plate its artwork needs.
 *
 * The crest files are JPEG art inside an `<svg>` shell, so each one paints an
 * opaque white background: the plate gives that edge a deliberate frame instead
 * of a raw white square, and keeps the crest readable on tinted, dark and light
 * surfaces alike. The radius is a percentage so it scales with the size the
 * caller asks for.
 *
 * Always decorative: every place that renders it prints the house name in text
 * beside it, so it is hidden from assistive technology.
 */
export function HouseMark({ slug, className }: HouseMarkProps) {
  const brand = HOUSE_BRANDING[slug];

  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative block shrink-0 overflow-hidden rounded-[22%] border border-border/60 bg-white shadow-[0_8px_18px_-12px_rgba(0,0,0,0.6)]",
        className,
      )}
    >
      <img
        src={brand.crest}
        alt=""
        width={112}
        height={112}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-contain"
      />
    </span>
  );
}
