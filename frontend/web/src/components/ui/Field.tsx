import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  /** Rendered inside the input row, e.g. a show/hide password button. */
  trailing?: ReactNode;
}

/**
 * Labelled text input with inline validation feedback.
 *
 * The error text is wired through aria-describedby and aria-invalid so screen
 * readers announce it alongside the field (web.md §9 accessibility).
 *
 * The ref is forwarded so react-hook-form can focus the first invalid field.
 * Styling comes from the shared `.control` class so form fields, filters and
 * date pickers cannot drift apart.
 */
export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, error, hint, trailing, id, className, ...input },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;
  const message = error ?? hint;

  return (
    <div className="space-y-2">
      <label
        htmlFor={inputId}
        className="block text-[0.8125rem] font-medium tracking-[0.01em] text-foreground"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          ref={ref}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={cn("control", trailing && "pr-12", className)}
          {...input}
        />
        {trailing && (
          <div className="absolute inset-y-0 right-1.5 flex items-center">{trailing}</div>
        )}
      </div>
      {message && (
        <p
          id={messageId}
          className={cn("text-xs", error ? "text-destructive" : "text-muted-foreground")}
        >
          {message}
        </p>
      )}
    </div>
  );
});
