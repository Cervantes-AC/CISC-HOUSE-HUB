import type { ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface FilterBarProps {
  children: ReactNode;
  /** Names the control group for assistive tech. */
  label: string;
  /** Omit to render a bar without a reset action. */
  onClear?: () => void;
  clearDisabled?: boolean;
  /** Right-aligned mono note, e.g. "12 matches" or a window description. */
  summary?: string;
  className?: string;
}

/**
 * One shell for every filter row, so screens cannot drift apart.
 *
 * The reset control is always present but disabled when nothing is narrowed —
 * a reader can see that narrowing exists before they use it, and a disabled
 * button is an honest "there is nothing to undo" rather than a control that
 * appears and disappears under the cursor.
 */
export function FilterBar({
  children,
  label,
  onClear,
  clearDisabled,
  summary,
  className,
}: FilterBarProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "flex flex-wrap items-center gap-2.5 rounded-panel border border-border bg-card p-2.5 shadow-elev-1",
        className,
      )}
    >
      {children}

      <div className="ml-auto flex items-center gap-2.5">
        {summary && (
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-subtle">
            {summary}
          </span>
        )}
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            disabled={clearDisabled}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border border-line-strong bg-card px-3 text-xs font-medium shadow-elev-1",
              "transition-colors duration-200 ease-quint hover:border-primary/50 hover:bg-accent hover:text-foreground",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              "disabled:cursor-not-allowed disabled:opacity-45",
            )}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
