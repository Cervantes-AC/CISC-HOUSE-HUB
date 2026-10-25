/**
 * Central branding module (logo-branding.md §6): components import names,
 * asset paths and alt text from here — never inline hex values or filenames.
 *
 * The brand files in `public/branding/` are build-time copies of the single
 * source of truth in `assets/images/` (logo-branding.md §6 "copy into client
 * asset folders at build time"). House colors come from the backend
 * (`houses.color_hex`) whenever available; the tokens here are only fallbacks.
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
  crestAlt: string;
  /** Tailwind color utility backed by a theme token (fallback only). */
  colorClass: string;
}

export const HOUSE_BRANDING: Record<HouseSlug, HouseBrand> = {
  java: {
    slug: "java",
    name: "Java",
    crest: "/branding/house-java.svg",
    crestAlt: "House Java crest",
    colorClass: "bg-house-java",
  },
  python: {
    slug: "python",
    name: "Python",
    crest: "/branding/house-python.svg",
    crestAlt: "House Python crest",
    colorClass: "bg-house-python",
  },
  perl: {
    slug: "perl",
    name: "Perl",
    crest: "/branding/house-perl.svg",
    crestAlt: "House Perl crest",
    colorClass: "bg-house-perl",
  },
};

/** Match an API house name ("Java", "Java House", …) to its brand metadata. */
export function houseBrand(name: string): HouseBrand | null {
  const normalized = name.trim().toLowerCase().replace(/\s+house$/, "");

  return (HOUSE_BRANDING as Record<string, HouseBrand>)[normalized] ?? null;
}
