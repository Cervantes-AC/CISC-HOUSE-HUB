import type { ReactNode } from "react";
import { AlertTriangle, Inbox } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";

/**
 * Renders the standard data-fetching states (web.md §4.8):
 * loading, error, empty, success.
 *
 * Usage:
 *   <DataState query={useQuery(...)} render={(data) => <List items={data} />} />
 *
 * The loading state is a skeleton rather than a spinner so the page does not
 * jump when the data lands. Every state keeps a live region, and the error
 * state exposes the server message instead of a generic apology.
 */

interface Props<T> {
  // Minimal subset of TanStack QueryResult we need.
  query: {
    isPending: boolean;
    isError: boolean;
    data: T | undefined;
    error: Error | null;
  };
  render: (data: T) => ReactNode;
  empty?: (data: T) => boolean;
  /** Extra sentence under the empty title, e.g. "Try a different filter." */
  emptyHint?: string;
  /** Shows a retry affordance in the error state (usually `query.refetch`). */
  onRetry?: () => void;
  /** Compact placeholder for states embedded in a toolbar or small panel. */
  skeleton?: ReactNode;
}

export function DataState<T>({ query, render, empty, emptyHint, onRetry, skeleton }: Props<T>) {
  if (query.isPending) {
    if (skeleton) {
      return (
        <div role="status" aria-live="polite">
          <span className="sr-only">Loading…</span>
          {skeleton}
        </div>
      );
    }

    return (
      <div role="status" aria-live="polite" className="space-y-3 py-2">
        <span className="sr-only">Loading…</span>
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <div
        role="alert"
        aria-live="assertive"
        className="flex flex-col gap-3 rounded-panel border border-destructive/30 bg-destructive/[0.06] p-5 text-sm sm:flex-row sm:items-start sm:justify-between"
      >
        <div className="flex gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
          <div>
            <p className="font-medium text-destructive">Something went wrong</p>
            <p className="mt-1 text-muted-foreground">{query.error?.message ?? "Unknown error"}</p>
          </div>
        </div>
        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry} className="shrink-0">
            Try again
          </Button>
        )}
      </div>
    );
  }

  if (query.data === undefined) {
    return null;
  }

  if (empty && empty(query.data)) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center gap-2.5 rounded-panel border border-dashed border-border bg-surface-2 px-6 py-14 text-center"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-card ring-1 ring-border">
          <Inbox className="h-5 w-5 text-ink-subtle" aria-hidden="true" />
        </span>
        <p className="mt-1 text-sm font-medium">No records found.</p>
        {emptyHint && (
          <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">{emptyHint}</p>
        )}
      </div>
    );
  }

  return <>{render(query.data)}</>;
}
