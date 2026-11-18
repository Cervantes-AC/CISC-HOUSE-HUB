import type { DesktopPermission } from "../../../shared/api";

export interface AdminNavigationItem {
  id:
    | "students"
    | "houses"
    | "assignments"
    | "events"
    | "attendance"
    | "points"
    | "reports"
    | "users"
    | "announcements"
    | "audit-logs";
  label: string;
  permission: DesktopPermission;
}

export const ADMIN_NAVIGATION_ITEMS: readonly AdminNavigationItem[] = [
  { id: "students", label: "Students", permission: "students.view" },
  { id: "houses", label: "Houses", permission: "houses.view" },
  { id: "assignments", label: "House assignments", permission: "assignments.view" },
  { id: "events", label: "Events", permission: "events.view" },
  { id: "attendance", label: "Attendance", permission: "attendance.view" },
  { id: "points", label: "Points", permission: "points.view" },
  { id: "reports", label: "Reports", permission: "reports.view" },
  { id: "users", label: "User management", permission: "users.view" },
  {
    id: "announcements",
    label: "Announcements",
    permission: "announcements.view",
  },
  { id: "audit-logs", label: "Audit logs", permission: "audit_logs.view" },
];

export function getVisibleAdminNavigation(
  permissions: readonly DesktopPermission[],
): AdminNavigationItem[] {
  const granted = new Set(permissions);
  return ADMIN_NAVIGATION_ITEMS.filter((item) => granted.has(item.permission));
}
