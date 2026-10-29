import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

/**
 * House Banner controls are pills. The primary action is the only filled
 * element on a screen — CISC green with a green shadow, so exactly one call to
 * action reads at a glance instead of three competing blocks of colour.
 * Everything else is a white pill with a hairline edge.
 */
const VARIANT_CLASSES: Record<Variant, string> = {
  primary:
    "bg-primary text-primary-foreground shadow-[0_10px_24px_-16px_rgb(27_107_58_/_0.85)] hover:bg-[color-mix(in_oklab,var(--primary)_90%,#000)] hover:shadow-[0_14px_30px_-18px_rgb(27_107_58_/_0.9)] disabled:shadow-none",
  secondary:
    "border border-line-strong bg-card text-foreground shadow-elev-1 hover:border-primary/50 hover:bg-accent",
  ghost: "text-muted-foreground hover:bg-accent hover:text-foreground",
  danger:
    "bg-destructive text-destructive-foreground shadow-[0_10px_24px_-16px_rgb(179_38_30_/_0.8)] hover:bg-destructive/90 disabled:shadow-none",
};

const SIZE_CLASSES: Record<Size, string> = {
  sm: "h-8 gap-1.5 px-3.5 text-xs",
  md: "h-10 gap-2 px-4.5 text-[0.8125rem]",
  lg: "h-11 gap-2 px-6 text-sm",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

/** Shared button — one place for focus, disabled and loading styles. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", className, type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex items-center justify-center rounded-full font-medium tracking-[0.005em]",
        "transition-[background-color,color,border-color,box-shadow,transform] duration-200 ease-quint",
        "active:translate-y-px disabled:active:translate-y-0",
        "disabled:cursor-not-allowed disabled:opacity-45",
        "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    />
  );
});
