/**
 * Central branding module (logo-branding.md §6): components import names,
 * asset paths and alt text from here — never inline hex values or filenames.
 *
 * The brand files in `public/branding/` are build-time copies of the single
 * source of truth in `assets/images/` (logo-branding.md §6 "copy into client
 * asset folders at build time"):
 *
 *   assets/images/house_of_java.svg   → public/branding/house-java.svg
 *   assets/images/house_of_python.svg → public/branding/house-python.svg
 *   assets/images/house_of_perl.svg   → public/branding/house-perl.svg
 *   assets/images/cisc_logo.svg       → public/branding/cisc-logo.svg
 *
 * Re-copy them whenever the source art changes: the copies are plain files, so
 * nothing warns when they drift apart.
 *
 * Note: the house crest files are JPEG artwork wrapped in an `<svg>` shell, so
 * they have an opaque white background. `crest` is that original; `crestCutout`
 * is the transparent derivative the UI renders where the crest must sit on a
 * surface without a plate. Regenerate it with `node scripts/make-crest-cutouts.mjs`
 * after any source art change.
 *
 * House colors come from the backend (`houses.color_hex`) whenever available;
 * the tokens here are only fallbacks.
 */

export const SYSTEM_BRANDING = {
  name: "CISC House Hub",
  shortName: "CISC",
  description:
    "A centralized system for college house membership, events, attendance, points and standings.",
  logo: "/branding/cisc-logo.svg",
  logoAlt: "CISC House Hub logo",
} as const;

export type HouseSlug = "java" | "python" | "perl";

interface HouseBrand {
  slug: HouseSlug;
  name: string;
  crest: string;
  /** Transparent WebP cut-out of the same art, for surfaces with no plate. */
  crestCutout: string;
  crestAlt: string;
  /** Tailwind color utility backed by a theme token (fallback only). */
  colorClass: string;
  /** Raw token, for gradients and box shadows applied via inline style. */
  colorVar: string;
  accentVar: string;
  /**
   * The house colour at paper strength: a tinted panel, its hairline, and the
   * ink that stays legible on it. These are what let a card state "this
   * belongs to Java" without painting the primary hue edge to edge.
   */
  washClass: string;
  lineClass: string;
  inkClass: string;
}

export const HOUSE_BRANDING: Record<HouseSlug, HouseBrand> = {
  java: {
    slug: "java",
    name: "Java",
    crest: "/branding/house-java.svg",
    crestCutout: "/branding/house-java-crest.webp",
    crestAlt: "House Java crest",
    colorClass: "bg-house-java",
    colorVar: "var(--house-java)",
    accentVar: "var(--house-java-accent)",
    washClass: "bg-house-java-wash",
    lineClass: "border-house-java-line",
    inkClass: "text-house-java",
  },
  python: {
    slug: "python",
    name: "Python",
    crest: "/branding/house-python.svg",
    crestCutout: "/branding/house-python-crest.webp",
    crestAlt: "House Python crest",
    colorClass: "bg-house-python",
    colorVar: "var(--house-python)",
    accentVar: "var(--house-python-accent)",
    washClass: "bg-house-python-wash",
    lineClass: "border-house-python-line",
    inkClass: "text-house-python",
  },
  perl: {
    slug: "perl",
    name: "Perl",
    crest: "/branding/house-perl.svg",
    crestCutout: "/branding/house-perl-crest.webp",
    crestAlt: "House Perl crest",
    colorClass: "bg-house-perl",
    colorVar: "var(--house-perl)",
    accentVar: "var(--house-perl-accent)",
    washClass: "bg-house-perl-wash",
    lineClass: "border-house-perl-line",
    inkClass: "text-house-perl",
  },
};

/** Match an API house name ("Java", "Java House", …) to its brand metadata. */
export function houseBrand(name: string): HouseBrand | null {
  const normalized = name
    .trim()
    .toLowerCase()
    .replace(/\s+house$/, "");

  return (HOUSE_BRANDING as Record<string, HouseBrand>)[normalized] ?? null;
}
