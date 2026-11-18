import { cn } from "@/lib/utils";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  /** Optional figure printed after the label, e.g. a record count. */
  count?: number;
}

interface SegmentedProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  /** Names the group for assistive tech, e.g. "Filter by status". */
  label: string;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Mutually exclusive filter pills.
 *
 * Buttons (not tabs) because these narrow a list in place rather than swapping
 * a panel: `aria-pressed` is the honest announcement, and every value stays
 * reachable by Tab so a keyboard user never has to learn arrow-key semantics
 * to filter a table.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  size = "sm",
  className,
}: SegmentedProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "inline-flex max-w-full flex-wrap items-center gap-1 rounded-full border border-line-strong bg-surface-2 p-1",
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value;

        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full font-medium transition-colors duration-200 ease-quint",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              size === "sm" ? "px-3 py-1 text-xs" : "px-3.5 py-1.5 text-[0.8125rem]",
              active
                ? "bg-primary text-primary-foreground shadow-elev-1"
                : "text-muted-foreground hover:bg-surface-3 hover:text-foreground",
            )}
          >
            {option.label}
            {option.count !== undefined && (
              <span
                className={cn(
                  "tabular text-[10px]",
                  active ? "text-primary-foreground/70" : "text-ink-subtle",
                )}
              >
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
