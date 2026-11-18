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
 * context, and the page actions.
 *
 * On paper the title carries weight rather than lightness — a medium weight at
 * a tight track holds the page together now that the background is bright. The
 * band closes with a rule that fades at both ends, so the page starts without a
 * hard box edge.
 */
export function PageHeader({ title, eyebrow, description, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        "relative flex flex-col gap-5 pb-7 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        {eyebrow && <SectionLabel>{eyebrow}</SectionLabel>}
        <h1
          className={cn(
            "text-[2.05rem] font-medium leading-[1.05] tracking-[-0.028em] sm:text-[2.5rem]",
            eyebrow && "mt-3",
          )}
        >
          {title}
        </h1>
        {description && (
          <p className="mt-3 max-w-2xl text-[0.9375rem] leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      <span aria-hidden="true" className="rule-fade absolute inset-x-0 bottom-0 h-px" />
    </header>
  );
}
