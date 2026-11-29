import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: ReactNode;
  /** Mono eyebrow that names the module, e.g. "House records". */
  eyebrow?: string;
  description?: ReactNode;
  /** Primary and secondary page actions, right-aligned on wide screens. */
  actions?: ReactNode;
  className?: string;
}

/**
 * The opening band of every module screen: eyebrow, title, one sentence of
 * context, and the page actions.
 *
 * On paper the title carries weight rather than lightness — a medium weight at
 * a tight track holds the page together now that the background is bright. The
 * band closes with a rule that fades at both ends, so the page starts without a
 * hard box edge.
 */
/** `eyebrow` is accepted so callers compile, and is not shown (spec: no labels above titles). */
export function PageHeader({ title, description, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-4 pb-6 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="text-[1.75rem] font-bold leading-[1.1] sm:text-[2.25rem]">{title}</h1>
        {description && (
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
