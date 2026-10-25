import type { ReactNode } from "react";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  /** Mono eyebrow that names the module, e.g. "House records". */
  eyebrow?: string;
  description?: ReactNode;
  /** Primary and secondary page actions, right-aligned on wide screens. */
  actions?: ReactNode;
  className?: string;
}

/**
 * The opening band of every module screen: eyebrow, title, one sentence of
 * context, and the page actions. It replaces the bare `<h1>` that each page
 * used to carry, without adding a second heading level.
 */
export function PageHeader({ title, eyebrow, description, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-5 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        {eyebrow && <SectionLabel>{eyebrow}</SectionLabel>}
        <h1
          className={cn(
            "text-[1.7rem] font-semibold leading-tight tracking-[-0.03em] sm:text-3xl",
            eyebrow && "mt-3",
          )}
        >
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
