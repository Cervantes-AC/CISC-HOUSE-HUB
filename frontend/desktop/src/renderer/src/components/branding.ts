import javaCrest from "../assets/branding/house-java-crest.webp";
import perlCrest from "../assets/branding/house-perl-crest.webp";
import pythonCrest from "../assets/branding/house-python-crest.webp";

interface HouseBrand {
  slug: "java" | "python" | "perl";
  crest: string;
  crestAlt: string;
  /** CSS variables from the shared tokens. */
  color: string;
  accent: string;
}

const brand = (slug: HouseBrand["slug"], name: string, crest: string): HouseBrand => ({
  slug,
  crest,
  crestAlt: `House ${name} crest`,
  color: `var(--house-${slug})`,
  accent: `var(--house-${slug}-accent)`,
});

const HOUSES: Record<string, HouseBrand> = {
  java: brand("java", "Java", javaCrest),
  python: brand("python", "Python", pythonCrest),
  perl: brand("perl", "Perl", perlCrest),
};

/** Match an API house name ("Java", "Java House") to its brand, as on web. */
export function houseBrand(name: string): HouseBrand | null {
  return HOUSES[name.trim().toLowerCase().replace(/\s+house$/, "")] ?? null;
}
