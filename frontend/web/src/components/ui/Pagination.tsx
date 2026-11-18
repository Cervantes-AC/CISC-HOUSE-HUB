import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/Button";

interface PaginationProps {
  page: number;
  lastPage: number;
  /** Total record count, when the API exposes it. */
  total?: number;
  /** Plural noun for the total, e.g. "events". */
  itemLabel?: string;
  onPageChange: (page: number) => void;
  /** Page size controls appear only when the caller can re-query with one. */
  perPage?: number;
  onPerPageChange?: (perPage: number) => void;
  pageSizeOptions?: readonly number[];
}

const DEFAULT_PAGE_SIZES = [25, 50, 100] as const;

/**
 * Prev/next pager plus an optional page-size selector.
 *
 * The count line states the visible slice ("26–50 of 137") whenever the API
 * reports a total, so a reader always knows whether they are looking at all of
 * something or one page of it. The toolbar also survives a single-page result
 * when a page size can still be changed — otherwise the control would vanish at
 * exactly the moment it becomes useful.
 */
export function Pagination({
  page,
  lastPage,
  total,
  itemLabel,
  onPageChange,
  perPage,
  onPerPageChange,
  pageSizeOptions = DEFAULT_PAGE_SIZES,
}: PaginationProps) {
  const selectId = useId();
  const showToolbar = lastPage > 1 || Boolean(onPerPageChange);
  if (!showToolbar) return null;

  const first = perPage && total ? (page - 1) * perPage + 1 : undefined;
  const last = perPage && total ? Math.min(page * perPage, total) : undefined;

  return (
    <nav
      aria-label="Pagination"
      className="relative flex flex-wrap items-center justify-between gap-3 pt-5 text-sm"
    >
      <span aria-hidden="true" className="rule-fade absolute inset-x-0 top-0 h-px" />
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-subtle">
        {first !== undefined && last !== undefined ? (
          <>
            Showing <span className="tabular text-foreground">{first}</span>–
            <span className="tabular text-foreground">{last}</span> of{" "}
            <span className="tabular text-foreground">{total}</span>
            {itemLabel && ` ${itemLabel}`}
          </>
        ) : (
          <>
            Page <span className="tabular text-foreground">{page}</span> / {lastPage}
            {total !== undefined && itemLabel && (
              <>
                {" · "}
                <span className="tabular">{total}</span> {itemLabel}
              </>
            )}
          </>
        )}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        {onPerPageChange && (
          <div className="flex items-center gap-1.5">
            <label
              htmlFor={selectId}
              className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-subtle"
            >
              Rows
            </label>
            <select
              id={selectId}
              value={perPage}
              onChange={(event) => onPerPageChange(Number(event.target.value))}
              className="control h-8 w-auto px-2 text-xs"
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>
        )}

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
