import type { QueryClient } from "@tanstack/react-query";

/**
 * Refresh every read surface a write invalidates.
 *
 * List modules key their queries by module name (["students"], ["attendance"]),
 * but the report endpoints are keyed separately (["reports", …]) because they
 * aggregate across modules. Invalidating only the module key leaves the
 * dashboard and the reports page showing pre-change figures until a reload,
 * which reads as data loss to the user.
 *
 * Query-key prefixes only — pass the roots, not a full tuple.
 */
export function invalidateAfterWrite(queryClient: QueryClient, roots: string[]): void {
  for (const root of roots) {
    queryClient.invalidateQueries({ queryKey: [root] });
  }
}
