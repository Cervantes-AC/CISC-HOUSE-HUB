import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

interface ConfirmDialogProps {
  title: string;
  description?: string;
  /** Human description of what is about to happen, shown as the body. */
  body?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "primary" | "danger";
  pending?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * Confirmation for a consequential, state-changing action.
 *
 * Master prompt §26: dialogs that change server state outside of an
 * ordinary form must state the consequence before the user commits.
 * The action button is disabled while the request is in flight, so a
 * double click cannot submit twice.
 */
export function ConfirmDialog({
  title,
  description,
  body,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "primary",
  pending = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Dialog
      open
      onClose={pending ? () => undefined : onClose}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            onClick={onConfirm}
            disabled={pending}
          >
            {pending ? "Working…" : confirmLabel}
          </Button>
        </>
      }
    >
      {body && <div className="text-sm leading-relaxed text-muted-foreground">{body}</div>}
    </Dialog>
  );
}
