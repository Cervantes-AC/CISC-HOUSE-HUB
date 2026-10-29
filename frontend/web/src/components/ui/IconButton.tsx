import { forwardRef, type ButtonHTMLAttributes } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "secondary" | "ghost";

const VARIANT_CLASSES: Record<Variant, string> = {
  secondary:
    "border border-border bg-surface-2 text-muted-foreground hover:border-primary/45 hover:text-foreground",
  ghost: "text-muted-foreground hover:bg-accent hover:text-foreground",
};

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** Accessible name; also rendered as the native tooltip. */
  label: string;
  icon: LucideIcon;
  variant?: Variant;
  /** Spins the icon while a fetch or mutation is in flight. */
  busy?: boolean;
}

/**
 * Square-of-none control for a single glyph — refresh, copy, download, expand.
 *
 * These sit in toolbars where a word would be repeated on every page, so the
 * label is delivered through `aria-label` and `title` instead of visible text.
 */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, icon: Icon, variant = "secondary", busy = false, className, type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
        "transition-[background-color,color,border-color,box-shadow,transform] duration-200 ease-quint",
        "active:translate-y-px disabled:active:translate-y-0",
        "disabled:cursor-not-allowed disabled:opacity-45",
        "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring",
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    >
      <Icon className={cn("h-4 w-4", busy && "animate-spin")} aria-hidden="true" />
    </button>
  );
});
