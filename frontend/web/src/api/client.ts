import createClient from "openapi-fetch";
import { SESSION_EXPIRED_EVENT } from "@/lib/session";
import type { paths } from "./schema";

/**
 * Typed OpenAPI client generated from the Scramble document.
 *
 * Sanctum SPA cookie flow (see docs/security-checklist.md §2):
 *  1. GET /sanctum/csrf-cookie once — Laravel sets an `XSRF-TOKEN` cookie
 *     (encrypted session token) plus the `cisc-house-hub-session` cookie.
 *  2. Every subsequent state-changing request (POST/PUT/PATCH/DELETE) must
 *     echo the encrypted token back as `X-XSRF-TOKEN` header. Laravel's
 *     VerifyCsrfToken middleware decrypts and compares it to the session.
 *  3. `credentials: "include"` is required so cookies are sent cross-port
 *     (5173 → 8000 in dev, proxied as same-origin, but kept explicit).
 *  4. On 419 (session rotated or token stale) we re-fetch the CSRF cookie
 *     ONCE and retry the request with the fresh token.
 *
 * Paths in the generated schema include the `/v1` segment; the base URL
 * carries the `/api` prefix so the Vite dev proxy or Nginx forwards them
 * to Laravel.
 */

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "") + "/api";

/** Read a specific cookie value from `document.cookie` (unencoded → decoded). */
function readCookie(name: string): string | undefined {
  const match = document.cookie.split("; ").find((row) => row.startsWith(name + "="));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}

/** Fetch (or re-fetch) the CSRF token from Sanctum. Awaits the cookie set. */
async function ensureCsrf(): Promise<void> {
  await fetch(`${BASE_URL.replace("/api", "")}/sanctum/csrf-cookie`, {
    credentials: "include",
    method: "GET",
  });
  // Wait for the browser to expose the cookie (some environments set async).
  await new Promise((r) => setTimeout(r, 50));
}

/**
 * Clone the outgoing request adding credentials + X-XSRF-TOKEN header.
 * The Laravel `VerifyCsrfToken` middleware accepts the encrypted cookie
 * value when passed through this header.
 */
async function performFetch(input: Request, withCsrf: boolean): Promise<Response> {
  const headers = new Headers(input.headers);
  if (withCsrf) {
    const token = readCookie("XSRF-TOKEN");
    if (token) headers.set("X-XSRF-TOKEN", token);
  }

  const request = new Request(input, {
    credentials: "include",
    headers,
  });
  return globalThis.fetch(request);
}

let csrfReady = false;

/** Auth endpoints answer 401 as a matter of course (wrong password, guest). */
function isAuthEndpoint(url: string): boolean {
  try {
    return new URL(url, window.location.origin).pathname.startsWith("/api/v1/auth/");
  } catch {
    return false;
  }
}

const client = createClient<paths>({
  baseUrl: BASE_URL,
  // Always ask for JSON: the API answers in JSON by design, and an explicit
  // Accept header keeps error responses parseable behind any proxy.
  headers: { Accept: "application/json" },
  fetch: async (input: Request) => {
    const method = input.method.toUpperCase();
    const isStateful = method !== "GET" && method !== "HEAD";

    if (isStateful && !csrfReady) {
      await ensureCsrf();
      csrfReady = true;
    }

    // A Request body can only be consumed once, and building a new Request
    // from `input` consumes it. Keep a clone so the 419 retry below can send
    // the same payload again instead of throwing a construction error.
    const retry = input.clone();

    const response = await performFetch(input, isStateful);

    // CSRF mismatch: refresh token once and retry the original request.
    if (response.status === 419 && isStateful) {
      csrfReady = false;
      await ensureCsrf();
      csrfReady = true;
      return performFetch(retry, true);
    }

    // The session died while the page was open. Tell the auth provider so the
    // shell drops to the sign-in screen instead of every panel claiming to be
    // empty for lack of data.
    if (response.status === 401 && !isAuthEndpoint(input.url)) {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }

    return response;
  },
});

export { client };

/** Reset the CSRF cache — called after logout so the next login gets a
 *  fresh token. */
export function resetCsrf() {
  csrfReady = false;
}
