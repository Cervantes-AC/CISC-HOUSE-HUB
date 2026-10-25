import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface PaginationProps {
  page: number;
  lastPage: number;
  /** Total record count, when the API exposes it. */
  total?: number;
  /** Plural noun for the total, e.g. "events". */
  itemLabel?: string;
  onPageChange: (page: number) => void;
}

/**
 * Prev/next pager shared by the list modules. Renders nothing when the result
 * fits on one page, so a short list never grows an empty toolbar.
 *
 * The buttons are real buttons (not links) because paging is client state on
 * these screens, and they stay disabled at the ends rather than disappearing.
 */
export function Pagination({ page, lastPage, total, itemLabel, onPageChange }: PaginationProps) {
  if (lastPage <= 1) return null;

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm"
    >
      <p className="text-muted-foreground">
        Page <span className="tabular font-medium text-foreground">{page}</span> of{" "}
        <span className="tabular font-medium text-foreground">{lastPage}</span>
        {total !== undefined && itemLabel && (
          <>
            {" · "}
            <span className="tabular">{total}</span> {itemLabel}
          </>
        )}
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Previous
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= lastPage}
        >
          Next
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
