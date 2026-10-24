import createClient from "openapi-fetch";
import type { paths } from "./schema";

/**
 * Typed OpenAPI client generated from the Scramble document.
 *
 * - Uses `credentials: "include"` for Sanctum SPA cookie auth.
 * - Fetches CSRF token (`/sanctum/csrf-cookie`) before the first state-
 *   changing request, and on 419 responses (CSRF token mismatch).
 * - Paths in the generated schema include the `/v1` segment; the base URL
 *   carries the `/api` prefix so the Vite dev proxy or Nginx forwards them
 *   to Laravel.
 */

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "") + "/api";

// Lazily fetch CSRF token once per session.
let csrfFetched = false;
async function ensureCsrf(): Promise<void> {
  if (csrfFetched) return;
  await fetch(`${BASE_URL.replace("/api", "")}/sanctum/csrf-cookie`, {
    credentials: "include",
    method: "GET",
  });
  csrfFetched = true;
}

const client = createClient<paths>({
  baseUrl: BASE_URL,
  fetch: async (input: Request) => {
    const method = input.method.toUpperCase();
    const isStateful = method !== "GET" && method !== "HEAD";

    if (isStateful) {
      await ensureCsrf();
    }

    // Clone the request with credentials included.
    const request = new Request(input, { credentials: "include" });
    const response = await globalThis.fetch(request);

    // 419 = CSRF token mismatch (session rotated). Re-fetch CSRF once.
    if (response.status === 419 && isStateful) {
      csrfFetched = false;
      await ensureCsrf();
    }

    return response;
  },
});

export { client };

/** Reset the CSRF cache — called after logout so the next login gets a
 *  fresh token. */
export function resetCsrf() {
  csrfFetched = false;
}
