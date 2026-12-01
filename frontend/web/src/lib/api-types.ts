/**
 * Shared API response envelope types and payload DTOs.
 *
 * Envelopes mirror docs/backend docu/backend.md §6.3:
 *   - Single record:          { data: {...} }
 *   - Collection (paginated): { data: [...], meta: {...} }
 *   - Validation error (400, 409 or 422): { message: string, errors: { field: [msgs] } }
 *
 * The generated OpenAPI types (src/api/schema.d.ts) describe routes and
 * parameters; these DTOs describe the payload shapes used by screens.
 */

import type { Role } from "./roles";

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

/** GET /api/v1/public/houses — approved public scope (no member counts). */
export interface PublicHouse {
  id: number;
  name: string;
  color_hex: string | null;
  motto: string | null;
  description: string | null;
}

/** GET /api/v1/public/rankings and /api/v1/rankings. */
export interface RankingRow {
  rank: number;
  house_id: number;
  name: string;
  total_points: number;
}

/** GET /api/v1/users — UserResource. */
export interface UserAccount {
  id: number;
  full_name: string;
  email: string;
  role: Role;
  officer_house_id: number | null;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string | null;
}

/** GET /api/v1/students — StudentResource (house present only when assigned). */
export interface StudentRecord {
  id: number;
  student_number: string;
  user_id: number | null;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  full_name: string;
  course: string;
  year_level: number;
  is_active: boolean;
  deactivated_at: string | null;
  house?: {
    assignment_id: number;
    house_id: number;
    house_name: string | null;
    assigned_at: string | null;
  } | null;
  created_at: string | null;
  updated_at: string | null;
}

/** GET /api/v1/houses. */
export interface HouseRecord {
  id: number;
  name: string;
  color_hex: string | null;
  motto: string | null;
  description: string | null;
}
