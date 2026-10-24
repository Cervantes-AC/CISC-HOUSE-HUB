import type { ReactNode } from "react";

/**
 * Renders the standard five data-fetching states (web.md §4.8):
 * loading, error, empty, success.
 *
 * Usage:
 *   <DataState query={useQuery(...)} render={(data) => <List items={data} />} />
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
}

export function DataState<T>({ query, render, empty }: Props<T>) {
  if (query.isPending) {
    return (
      <div className="flex items-center justify-center py-12" role="status" aria-live="polite">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <span className="ml-2 text-sm text-muted-foreground">Loading…</span>
      </div>
    );
  }

  if (query.isError) {
    return (
      <div role="alert" aria-live="assertive" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        <p className="font-medium">Something went wrong</p>
        <p className="mt-1">{query.error?.message ?? "Unknown error"}</p>
      </div>
    );
  }

  if (query.data === undefined) {
    return null;
  }

  if (empty && empty(query.data)) {
    return (
      <div className="py-12 text-center text-sm text-muted-foreground" role="status" aria-live="polite">
        No records found.
      </div>
    );
  }

  return <>{render(query.data)}</>;
}
