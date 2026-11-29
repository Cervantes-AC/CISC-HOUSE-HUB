import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SectionLabelProps {
  children: ReactNode;
  className?: string;
}

/**
 * Editorial eyebrow: mono, small caps, anchored by a fading rule that ties it
 * to the page grid. Sits above a section heading; it is a `<p>`, not a heading,
 * so the document outline stays based on the real h2/h3 levels.
 */
export function SectionLabel({ children, className }: SectionLabelProps) {
  return <p className={cn("text-sm font-semibold text-ink-subtle", className)}>{children}</p>;
}
