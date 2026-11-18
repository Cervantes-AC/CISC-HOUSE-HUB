import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { client } from "@/api/client";

/**
 * Typed access to the administrative user directory (Phase 3/5).
 *
 * Every mutation here mirrors a server-enforced boundary — Laravel's UserPolicy
 * still decides authorization for each call, so the UI offering an action never
 * grants it. Response envelopes are cast locally because Scramble emits the
 * paginated resource shape as `unknown[]`; the fields below match
 * backend/app/Http/Resources/UserResource.php exactly.
 */

export type UserRole = "admin" | "house_officer" | "faculty" | "student";

export type AccountStatus = "pending" | "active" | "suspended" | "deactivated" | "invited";

/** Mirrors UserResource::toArray(). */
export interface UserRow {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  officer_house_id: number | null;
  is_active: boolean;
  account_status: AccountStatus | null;
  status_reason: string | null;
  last_login_at: string | null;
  created_at: string | null;
}

interface ListResult {
  data: UserRow[];
  meta: { current_page: number; last_page: number; total: number };
}

export interface UserListFilters {
  page?: number;
  perPage?: number;
  search?: string;
  role?: UserRole | "";
  account_status?: AccountStatus | "";
  officer_house_id?: number | "";
  /** `true` narrows to sign-in-capable accounts; omitted means "both". */
  is_active?: boolean;
}

const EMPTY_LIST: ListResult = {
  data: [],
  meta: { current_page: 1, last_page: 1, total: 0 },
};

/** Turn a Laravel validation error body into one readable sentence. */
export function describeUserError(error: unknown, fallback: string): string {
  const payload = error as { message?: string; errors?: Record<string, string[]> } | undefined;
  const firstFieldError = payload?.errors ? Object.values(payload.errors).flat()[0] : undefined;

  return firstFieldError ?? payload?.message ?? fallback;
}

export function useUsers(filters: UserListFilters) {
  return useQuery({
    queryKey: ["users", filters],
    queryFn: async (): Promise<ListResult> => {
      const query: Record<string, string> = {
        page: String(filters.page ?? 1),
        per_page: String(filters.perPage ?? 25),
      };
      if (filters.search) query.search = filters.search;
      if (filters.role) query.role = filters.role;
      if (filters.account_status) query.account_status = filters.account_status;
      if (filters.officer_house_id) query.officer_house_id = String(filters.officer_house_id);
      // The controller branches on has('is_active'), so only send it when set.
      if (filters.is_active) query.is_active = "true";

      const { data, error } = await client.GET("/v1/users", {
        params: { query: query as never },
      });

      if (error) throw new Error(describeUserError(error, "Users could not be loaded."));

      return (data as unknown as ListResult) ?? EMPTY_LIST;
    },
  });
}

/** House options for the officer-assignment fields. */
export interface HouseOption {
  id: number;
  name: string;
}

export function useHouseOptions() {
  return useQuery({
    queryKey: ["houses", "options"],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<HouseOption[]> => {
      const { data } = await client.GET("/v1/houses");
      const rows = (data as unknown as { data?: HouseOption[] } | undefined)?.data ?? [];
      return rows.map((h) => ({ id: h.id, name: h.name }));
    },
  });
}

export interface StoreUserInput {
  full_name: string;
  email: string;
  role: UserRole;
  officer_house_id: number | null;
}

export function useCreateUser() {
  const queryClient = useQueryClient();

  return useMutation<UserRow, Error, StoreUserInput>({
    mutationFn: async (values) => {
      const { data, error } = await client.POST("/v1/users", { body: values });
      if (error) throw new Error(describeUserError(error, "The account could not be created."));
      return (data as unknown as { data: UserRow }).data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["users"] }),
  });
}

export interface UpdateUserInput {
  id: number;
  role?: UserRole;
  is_active?: boolean;
  officer_house_id?: number | null;
}

export function useUpdateUser() {
  const queryClient = useQueryClient();

  return useMutation<UserRow, Error, UpdateUserInput>({
    mutationFn: async ({ id, ...body }) => {
      const { data, error } = await client.PATCH("/v1/users/{user}", {
        params: { path: { user: id } },
        body,
      });
      if (error) throw new Error(describeUserError(error, "The account could not be updated."));
      return (data as unknown as { data: UserRow }).data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["users"] }),
  });
}

export function useApproveUser() {
  const queryClient = useQueryClient();

  return useMutation<UserRow, Error, number>({
    mutationFn: async (id) => {
      const { data, error } = await client.POST("/v1/users/{user}/approve", {
        params: { path: { user: id } },
      });
      if (error) throw new Error(describeUserError(error, "The account could not be activated."));
      return (data as unknown as { data: UserRow }).data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["users"] }),
  });
}

export function useSendPasswordReset() {
  const queryClient = useQueryClient();

  return useMutation<{ message?: string }, Error, number>({
    mutationFn: async (id) => {
      const { data, error } = await client.POST("/v1/users/{user}/send-password-reset", {
        params: { path: { user: id } },
      });
      if (error) throw new Error(describeUserError(error, "The reset link could not be sent."));
      return (data as { message?: string } | undefined) ?? {};
    },
    // The reset link is never returned; the audit trail is server-side, so no
    // list field changes — but the pending queue may need a refresh.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["users"] }),
  });
}

export function useRejectUser() {
  const queryClient = useQueryClient();

  return useMutation<UserRow, Error, { id: number; reason: string }>({
    mutationFn: async ({ id, reason }) => {
      const { data, error } = await client.POST("/v1/users/{user}/reject", {
        params: { path: { user: id } },
        body: { reason },
      });
      if (error) throw new Error(describeUserError(error, "The account could not be rejected."));
      return (data as unknown as { data: UserRow }).data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["users"] }),
  });
}

/**
 * Suspension is the reversible withdrawal of access (D-05): the account keeps
 * its identity, role and history, and only an administrator can lift it. A
 * reason is required server-side so the audit trail always explains the gap.
 */
export function useSuspendUser() {
  const queryClient = useQueryClient();

  return useMutation<UserRow, Error, { id: number; reason: string }>({
    mutationFn: async ({ id, reason }) => {
      const { data, error } = await client.POST("/v1/users/{user}/suspend", {
        params: { path: { user: id } },
        body: { reason },
      });
      if (error) throw new Error(describeUserError(error, "The account could not be suspended."));
      return (data as unknown as { data: UserRow }).data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["users"] }),
  });
}

/** Restore a suspended or deactivated account; the server clears its reason. */
export function useReactivateUser() {
  const queryClient = useQueryClient();

  return useMutation<UserRow, Error, number>({
    mutationFn: async (id) => {
      const { data, error } = await client.POST("/v1/users/{user}/reactivate", {
        params: { path: { user: id } },
      });
      if (error) throw new Error(describeUserError(error, "The account could not be reactivated."));
      return (data as unknown as { data: UserRow }).data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["users"] }),
  });
}

export interface LinkStudentInput {
  id: number;
  student_number: string;
  course: string;
  year_level: number;
  first_name?: string;
  middle_name?: string | null;
  last_name?: string;
}

export function useLinkStudentRecord() {
  const queryClient = useQueryClient();

  return useMutation<unknown, Error, LinkStudentInput>({
    mutationFn: async ({ id, ...body }) => {
      const { error } = await client.POST("/v1/users/{user}/link-student-record", {
        params: { path: { user: id } },
        // student_number/course/year_level are required; the optional name fields
        // default server-side to the account's own name (D-17).
        body: body as never,
      });
      if (error)
        throw new Error(describeUserError(error, "The student record could not be linked."));
      return null;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      queryClient.invalidateQueries({ queryKey: ["students"] });
    },
  });
}
