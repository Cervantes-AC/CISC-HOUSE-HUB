import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Action row pinned under the content. */
  footer?: ReactNode;
  className?: string;
}

/**
 * Modal dialog built on the native `<dialog>` element: the browser provides
 * focus trapping, inertness of the page behind it, and Escape handling, so
 * this primitive only has to keep React state and the element in sync.
 *
 * On ink, the modal is the brightest pane in the product: a near-opaque glass
 * sheet lifted off a dimmed, blurred page, with a single hairline of light
 * across its top edge.
 *
 * jsdom does not implement `showModal`, so the call is guarded — unit tests
 * can render the dialog without a polyfill.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // A modal dialog blocks interaction but not the page scroll behind it.
  useEffect(() => {
    if (!open) return;

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    // Clicking the ::backdrop dispatches on the dialog element itself.
    if (event.target === event.currentTarget) onClose();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={onClose}
      onClick={handleBackdropClick}
      className={cn(
        "relative m-auto w-[calc(100%-2rem)] max-w-lg rounded-panel border border-border bg-card p-0 text-foreground shadow-elev-3",
        "backdrop:bg-ink-deep/45 backdrop:backdrop-blur-sm",
        "open:animate-dialog",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-primary/45 to-transparent"
      />

      <div className="flex items-start justify-between gap-4 px-5 pt-5">
        <div className="min-w-0">
          <h2 id={titleId} className="text-xl font-medium leading-tight tracking-[-0.02em]">
            {title}
          </h2>
          {description && (
            <p id={descriptionId} className="mt-1.5 text-sm text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-[65vh] overflow-y-auto px-5 py-4">{children}</div>

      {footer && (
        <div className="flex flex-wrap justify-end gap-2 border-t border-border bg-surface-2 px-5 py-4">
          {footer}
        </div>
      )}
    </dialog>
  );
}
