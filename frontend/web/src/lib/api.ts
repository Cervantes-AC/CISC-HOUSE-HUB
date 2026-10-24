import { ApiError } from "./api-types";

/**
 * Minimal JSON API client for the Laravel backend.
 *
 * - Base URL comes from VITE_API_BASE_URL (empty string = same origin, which
 *   is the local-dev setup: Vite proxies /api to Laravel).
 * - `credentials: "include"` is required for Sanctum SPA cookie auth and is
 *   harmless for token-auth flows.
 * - Never put secrets here; VITE_* values are embedded in the public bundle.
 *
 * Phase 7 replaces this with an openapi-fetch typed client generated from the
 * Scramble OpenAPI document, keeping the same envelope handling.
 */

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";

type Json = Record<string, unknown> | unknown[] | null;

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { headers: initHeaders, ...rest } = init;
  const response = await fetch(`${BASE_URL}${path}`, {
    credentials: "include",
    ...rest,
    headers: {
      Accept: "application/json",
      ...(initHeaders as Record<string, string> | undefined),
    },
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const body = (await response.json().catch(() => null)) as
    | (ApiErrorBody & Record<string, unknown>)
    | null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      body?.message ?? `Request failed with status ${response.status}`,
      body?.errors,
    );
  }

  return body as T;
}

interface ApiErrorBody {
  message?: string;
  errors?: Record<string, string[]>;
}

export const api = {
  get: <T>(path: string) => request<T>(path),

  post: <T>(path: string, json?: Json) =>
    request<T>(path, {
      method: "POST",
      headers: json !== undefined ? { "Content-Type": "application/json" } : {},
      body: json !== undefined ? JSON.stringify(json) : undefined,
    }),

  patch: <T>(path: string, json: Json) =>
    request<T>(path, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(json),
    }),

  delete: <T = undefined>(path: string) => request<T>(path, { method: "DELETE" }),
};
