import { forwardRef, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Tone = "raised" | "sunken" | "glass";
type Padding = "none" | "sm" | "md" | "lg";

/**
 * Panes on paper. `raised` is the default content container: a white card with
 * a hairline rule and a low, wide shadow. `sunken` recesses a block inside a
 * card using the warm well tone; `glass` is a frosted sheet for overlays and
 * sticky toolbars, where the page must remain faintly visible underneath.
 */
const TONES: Record<Tone, string> = {
  raised: "border border-border bg-card shadow-elev-2",
  sunken: "border border-border bg-surface-2",
  glass: "border border-border bg-white/70 shadow-elev-2 backdrop-blur-xl",
};

const PADDING: Record<Padding, string> = {
  none: "",
  sm: "p-4",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
};

interface SurfaceProps extends HTMLAttributes<HTMLDivElement> {
  tone?: Tone;
  padding?: Padding;
  /** Hairline grain behind the content — decorative, never interactive. */
  texture?: boolean;
}

/**
 * The panel primitive. Card-like blocks pick one of three depths instead of
 * re-inventing a border + shadow combination per screen.
 *
 * The texture layer is isolated (`isolate` + `-z-10`) so it can never sit on
 * top of text, and it does not wrap `children` — a Surface can still be used
 * directly as a grid or flex container.
 */
export const Surface = forwardRef<HTMLDivElement, SurfaceProps>(function Surface(
  { tone = "raised", padding = "md", texture = false, className, children, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      className={cn(
        "relative isolate overflow-hidden rounded-panel",
        TONES[tone],
        PADDING[padding],
        className,
      )}
      {...props}
    >
      {texture && (
        <span aria-hidden="true" className="tex-grain pointer-events-none absolute inset-0 -z-10" />
      )}
      {children}
    </div>
  );
});
