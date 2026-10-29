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
  return (
    <p
      className={cn(
        "flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.2em] text-ink-subtle",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="h-0.5 w-7 rounded-full bg-gradient-to-r from-primary to-primary/15"
      />
      {children}
    </p>
  );
}
