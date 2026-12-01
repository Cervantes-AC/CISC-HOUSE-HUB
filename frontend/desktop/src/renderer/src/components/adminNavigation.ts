import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Calendar,
  ClipboardList,
  Home,
  LayoutDashboard,
  Megaphone,
  Plus,
  ScrollText,
  TrendingUp,
  UserCog,
  UserRound,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { DesktopPermission } from "../../../shared/api";

export const NAVIGATION_GROUPS = ["Overview", "Records", "Communication", "Administration", "Account"] as const;

export interface AdminNavigationItem {
  id:
    | "dashboard"
    | "notifications"
    | "analytics"
    | "profile"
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
  /** Null means every signed-in administrator may open it. */
  permission: DesktopPermission | null;
  group: (typeof NAVIGATION_GROUPS)[number];
  icon: LucideIcon;
}

// Grouped, ordered and labelled like NAV_SECTIONS in the web AppLayout.
export const ADMIN_NAVIGATION_ITEMS: readonly AdminNavigationItem[] = [
  { id: "dashboard", label: "Dashboard", permission: null, group: "Overview", icon: LayoutDashboard },
  { id: "notifications", label: "Notifications", permission: null, group: "Overview", icon: Bell },
  { id: "points", label: "Points", permission: "points.view", group: "Overview", icon: Plus },
  { id: "students", label: "Students", permission: "students.view", group: "Records", icon: Users },
  { id: "houses", label: "Houses", permission: "houses.view", group: "Records", icon: Home },
  { id: "assignments", label: "House assignments", permission: "assignments.view", group: "Records", icon: ArrowLeftRight },
  { id: "events", label: "Events", permission: "events.view", group: "Records", icon: Calendar },
  { id: "attendance", label: "Attendance", permission: "attendance.view", group: "Records", icon: ClipboardList },
  { id: "announcements", label: "Announcements", permission: "announcements.view", group: "Communication", icon: Megaphone },
  { id: "reports", label: "Reports", permission: "reports.view", group: "Administration", icon: BarChart3 },
  { id: "analytics", label: "Analytics", permission: "reports.view", group: "Administration", icon: TrendingUp },
  { id: "audit-logs", label: "Audit Logs", permission: "audit_logs.view", group: "Administration", icon: ScrollText },
  { id: "users", label: "User Accounts", permission: "users.view", group: "Administration", icon: UserCog },
  { id: "profile", label: "Profile", permission: null, group: "Account", icon: UserRound },
];

export function getVisibleAdminNavigation(
  permissions: readonly DesktopPermission[],
): AdminNavigationItem[] {
  const granted = new Set(permissions);
  return ADMIN_NAVIGATION_ITEMS.filter((item) => item.permission === null || granted.has(item.permission));
}
