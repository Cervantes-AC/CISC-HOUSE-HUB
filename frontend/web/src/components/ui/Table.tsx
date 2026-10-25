import type {
  HTMLAttributes,
  TableHTMLAttributes,
  TdHTMLAttributes,
  ThHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";

/**
 * Table shell + cells.
 *
 * The shell owns the frame and the horizontal scroll container, so wide tables
 * never break the page layout on a phone. Header cells carry the mono label
 * treatment; body rows get a quiet hover so the eye can track a line across
 * six columns.
 */

export function TableShell({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "overflow-x-auto rounded-panel border border-border/70 bg-card shadow-elev-1",
        className,
      )}
      {...props}
    />
  );
}

export function Table({ className, ...props }: TableHTMLAttributes<HTMLTableElement>) {
  return <table className={cn("w-full border-collapse text-sm", className)} {...props} />;
}

export function Th({ className, scope = "col", ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      scope={scope}
      className={cn(
        "whitespace-nowrap border-b border-border bg-surface-2 px-4 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-subtle",
        className,
      )}
      {...props}
    />
  );
}

export function Td({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn("px-4 py-3 align-middle", className)} {...props} />;
}

export function Tr({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={cn("border-t border-border/60 transition-colors hover:bg-surface-2/70", className)}
      {...props}
    />
  );
}
