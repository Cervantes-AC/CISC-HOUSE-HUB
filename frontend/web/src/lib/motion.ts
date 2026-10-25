import type { Transition, Variants } from "motion/react";

/**
 * The one motion system for the app (master prompt §5).
 *
 * Timing mirrors the CSS tokens in `index.css` (`--dur-*`, `--ease-*`), so a
 * CSS hover and a JS-driven reveal feel like the same animation language.
 * Components import variants from here instead of writing inline keyframes.
 */

/** Cubic-bezier(0.22, 1, 0.36, 1) — fast start, long settle. */
export const EASE_QUINT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const DUR = {
  fast: 0.18,
  base: 0.32,
  slow: 0.56,
} as const;

/** Scroll-reveal trigger: fire once, slightly before the element is fully in view. */
export const VIEWPORT = { once: true, margin: "-64px 0px -64px 0px" } as const;

export function transition(duration: number = DUR.base, delay = 0): Transition {
  return { duration, ease: EASE_QUINT, delay };
}

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: transition() },
};

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: transition(DUR.slow) },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: { opacity: 1, scale: 1, transition: transition() },
};

/** Parent that reveals its children one after another. */
export function stagger(staggerChildren = 0.07, delayChildren = 0): Variants {
  return {
    hidden: {},
    visible: { transition: { staggerChildren, delayChildren } },
  };
}

/** Child of a `stagger()` parent — same travel as `fadeUp`, shorter distance. */
export const listItem: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: transition(DUR.base) },
};
