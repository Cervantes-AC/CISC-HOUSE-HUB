/**
 * Role vocabulary and UI-level capability checks.
 *
 * These helpers only decide what a screen *offers*. Laravel policies remain the
 * authorization boundary for every protected operation (web.md §3.2).
 */

export const ROLES = ["admin", "house_officer", "faculty", "student"] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Administrator",
  house_officer: "House Officer",
  faculty: "Faculty",
  student: "Student",
};

export function roleLabel(role: Role | string): string {
  return ROLE_LABELS[role as Role] ?? role;
}

/** Staff roles that may open the reporting surface. */
export function canViewReports(role: Role | string): boolean {
  return role === "admin" || role === "house_officer" || role === "faculty";
}

/** Roles that may list student records (mirrors StudentPolicy::viewAny). */
export function canViewStudents(role: Role | string): boolean {
  return role === "admin" || role === "house_officer" || role === "faculty";
}

/** Roles that may maintain records (students, houses, events, points). */
export function isAdministrator(role: Role | string): boolean {
  return role === "admin";
}
