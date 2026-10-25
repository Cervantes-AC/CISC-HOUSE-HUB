import { Skeleton } from "@/components/ui/Skeleton";

/**
 * Suspense fallback for a lazily-loaded route. It mirrors the page skeleton
 * so navigation feels continuous instead of flashing an empty main region.
 */
export function RouteFallback() {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="space-y-4 py-2">
      {/* Every document state needs a level-one heading, including the few
          hundred milliseconds before a code-split page arrives. */}
      <h1 className="sr-only">Loading page</h1>
      <Skeleton className="h-8 w-52" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
