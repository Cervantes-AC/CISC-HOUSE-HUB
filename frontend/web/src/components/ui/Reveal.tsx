import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { fadeUp, VIEWPORT } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** Extra delay in seconds, for sequencing siblings after a section heading. */
  delay?: number;
  /**
   * Element to render. Use `li` when the reveal sits inside a list, so the
   * list keeps `<li>` as its only direct child (WCAG 1.3.1 / axe `list`).
   */
  as?: "div" | "li";
}

/**
 * Scroll-triggered reveal for a block of content.
 *
 * Fires once. Under `prefers-reduced-motion` the content renders as-is — no
 * transform, no opacity dip — so nothing ever depends on an animation to be
 * readable.
 */
export function Reveal({ children, className, delay = 0, as = "div" }: RevealProps) {
  const reduced = useReducedMotion();

  if (reduced) {
    return as === "li" ? (
      <li className={className}>{children}</li>
    ) : (
      <div className={className}>{children}</div>
    );
  }

  const animation = {
    className: cn(className),
    initial: "hidden",
    whileInView: "visible",
    viewport: VIEWPORT,
    variants: fadeUp,
    transition: { delay },
  } as const;

  return as === "li" ? (
    <motion.li {...animation}>{children}</motion.li>
  ) : (
    <motion.div {...animation}>{children}</motion.div>
  );
}
