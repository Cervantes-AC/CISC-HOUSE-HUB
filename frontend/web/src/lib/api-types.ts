/**
 * Shared API response envelope types.
 *
 * These mirror the conventions agreed in docs/backend docu/backend.md §6.3:
 *   - Single record:            { data: {...} }
 *   - Collection (paginated):   { data: [...], meta: {...} }
 *   - Validation error (422):   { message: string, errors: { field: [msgs] } }
 *
 * The concrete payload types will eventually be generated from the OpenAPI
 * spec (Scramble -> openapi-typescript). Until then these base shapes keep the
 * frontend and backend consistent.
 */

export interface ApiMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface ApiSingleResponse<T> {
  data: T;
}

export interface ApiListResponse<T> {
  data: T[];
  meta: ApiMeta;
}

export interface ApiValidationError {
  message: string;
  errors?: Record<string, string[]>;
}

/** Error thrown by the API client for any non-2xx response. */
export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(status: number, message: string, errors?: Record<string, string[]>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}
