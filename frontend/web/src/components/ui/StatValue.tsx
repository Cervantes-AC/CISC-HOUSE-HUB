import { useEffect, useRef } from "react";
import { animate, useReducedMotion } from "motion/react";
import { DUR, EASE_QUINT } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface StatValueProps {
  value: number;
  /** Formatter for both the animated text and the accessible text. */
  format?: (value: number) => string;
  /** Seconds to wait before counting — used to sequence a row of stats. */
  delay?: number;
  className?: string;
}

const defaultFormat = (value: number) => Math.round(value).toLocaleString();

/**
 * Count-up numeral.
 *
 * The tween writes straight to the DOM node, so it never re-renders React, and
 * the exact value is always exposed to assistive technology in a static node.
 * Under `prefers-reduced-motion` the final number is rendered immediately.
 */
export function StatValue({ value, format = defaultFormat, delay = 0, className }: StatValueProps) {
  const reduced = useReducedMotion();
  const node = useRef<HTMLSpanElement>(null);
  const from = reduced ? value : 0;

  useEffect(() => {
    const element = node.current;
    if (!element) return;

    if (reduced) {
      element.textContent = format(value);
      return;
    }

    const controls = animate(from, value, {
      duration: DUR.slow * 2,
      delay,
      ease: EASE_QUINT,
      onUpdate: (latest) => {
        element.textContent = format(latest);
      },
    });

    return () => controls.stop();
  }, [delay, format, from, reduced, value]);

  return (
    <>
      <span ref={node} aria-hidden="true" className={cn("tabular", className)}>
        {format(from)}
      </span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}
