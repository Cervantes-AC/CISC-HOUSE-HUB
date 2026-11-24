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
 * never break the page layout on a phone. On paper, a table is a white sheet
 * with a tinted header band: the mono uppercase header is one step quieter than
 * the body, and rows separate with a hairline rather than a fill.
 */

export function TableShell({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "relative overflow-x-auto rounded-panel border border-border bg-card shadow-elev-2",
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
        "whitespace-nowrap border-b border-border bg-surface-2 px-4 py-3 text-left font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink-subtle",
        className,
      )}
      {...props}
    />
  );
}

export function Td({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn("px-4 py-3.5 align-middle", className)} {...props} />;
}

export function Tr({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={cn(
        "border-t border-border transition-colors duration-200 hover:bg-surface-2/80",
        className,
      )}
      {...props}
    />
  );
}
