import { useId } from "react";
import { cn } from "@/lib/utils";

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  /** One line of consequence, rendered beside the label on wide screens. */
  description?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Binary filter control that keeps a filter row compact where a segmented group
 * would need two more pills ("All" / "Unread only").
 *
 * A real `input[type=checkbox]` carries the state so keyboards, form resets and
 * assistive tech behave natively; `role="switch"` only changes what is
 * announced. The visual track is drawn with `peer-*` from that input.
 */
export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled,
  className,
}: SwitchProps) {
  const id = useId();

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <label
        htmlFor={id}
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-200 ease-quint",
          "border-line-strong bg-surface-3",
          "peer-checked:border-primary peer-checked:bg-primary",
          // The knob is a child of this label, so the checked state has to be
          // forwarded through a descendant variant rather than `peer-*` alone.
          "peer-checked:[&>span]:translate-x-4",
          "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
          "peer-disabled:cursor-not-allowed peer-disabled:opacity-45",
        )}
      >
        <span
          aria-hidden="true"
          className="absolute left-0.5 h-3.5 w-3.5 rounded-full bg-white shadow-[0_1px_2px_rgb(20_32_27_/_0.35)] transition-transform duration-200 ease-quint"
        />
      </label>
      <label
        htmlFor={id}
        className={cn(
          "cursor-pointer text-xs font-medium text-muted-foreground transition-colors",
          "peer-checked:text-foreground",
          disabled && "cursor-not-allowed opacity-60",
        )}
      >
        {label}
        {description && (
          <span className="ml-1.5 hidden text-[11px] font-normal text-ink-subtle sm:inline">
            {description}
          </span>
        )}
      </label>
    </div>
  );
}
