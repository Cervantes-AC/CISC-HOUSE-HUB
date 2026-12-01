import { useState } from "react";
import { LogOut } from "lucide-react";
import type { DesktopPermission, DesktopUser } from "../../../shared/api";
import { getVisibleAdminNavigation, NAVIGATION_GROUPS } from "../components/adminNavigation";
import { CiscLogo } from "../components/CiscLogo";
import { HouseRibbon } from "../components/HouseRibbon";
import { DashboardPage } from "../pages/DashboardPage";
import { NotificationsPage } from "../pages/NotificationsPage";
import { ProfilePage } from "../pages/ProfilePage";
import { AssignmentsPage } from "../pages/AssignmentsPage";
import { AnnouncementsPage } from "../pages/AnnouncementsPage";
import { AuditLogsPage } from "../pages/AuditLogsPage";
import { AttendancePage } from "../pages/AttendancePage";
import { EventsPage } from "../pages/EventsPage";
import { PointsPage } from "../pages/PointsPage";
import { AnalyticsPage } from "../pages/AnalyticsPage";
import { ReportsPage } from "../pages/ReportsPage";
import { UsersPage } from "../pages/UsersPage";
import { HousesPage } from "../pages/HousesPage";
import { StudentsPage } from "../pages/StudentsPage";

interface AdminWorkspaceProps {
  user: DesktopUser;
  permissions: DesktopPermission[];
  onLogout: () => void;
  /** Called when the person changes their own details, so the sidebar shows the new name. */
  onUserChange?: (user: DesktopUser) => void;
}

export function AdminWorkspace({
  user,
  permissions,
  onLogout,
  onUserChange = () => undefined,
}: AdminWorkspaceProps) {
  const navigation = getVisibleAdminNavigation(permissions);
  const [activeSection, setActiveSection] = useState("dashboard")
  const [unread, setUnread] = useState<number | null>(null);
  const activeItem =
    navigation.find((item) => item.id === activeSection) ?? navigation[0];

  if (!activeItem) {
    return (
      <section className="module-page" role="status">
        <h1>No administrator sections are available</h1>
        <p>Ask an administrator to review your desktop permissions.</p>
        <button className="quiet-button" type="button" onClick={onLogout}>
          Sign out
        </button>
      </section>
    );
  }

  return (
    <div className="admin-workspace">
      <aside className="workspace-sidebar">
        <HouseRibbon />
        <div className="workspace-brand">
          <CiscLogo size={36} />
          <span className="brand-name">CISC House Hub</span>
        </div>
        <nav aria-label="Administrator sections">
          {NAVIGATION_GROUPS.map((group) => {
            const items = navigation.filter((item) => item.group === group);
            if (items.length === 0) return null;
            return (
              <div key={group}>
                <p className="workspace-nav-group">{group}</p>
                <ul>
                  {items.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={`workspace-nav-item${item.id === activeItem.id ? " is-active" : ""}`}
                        aria-current={item.id === activeItem.id ? "page" : undefined}
                        onClick={() => setActiveSection(item.id)}
                      >
                        <item.icon className="workspace-nav-icon" aria-hidden="true" />
                        {item.label}
                        {item.id === "notifications" && unread ? <span className="workspace-nav-badge" aria-label={`${unread} unread`}>{unread}</span> : null}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>
        <div className="workspace-account">
          <div className="workspace-identity">
            <span className="workspace-user" title={user.full_name}>{user.full_name}</span>
            <span className="workspace-email" title={user.email}>{user.email}</span>
          </div>
          <button className="workspace-signout" type="button" onClick={onLogout}>
            <LogOut className="workspace-nav-icon" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>
      <div className="workspace-content">
        <p className="workspace-topbar">{activeItem.label}</p>
        {activeItem.id === "dashboard" ? (
          <DashboardPage permissions={permissions} onOpen={setActiveSection} />
        ) : activeItem.id === "notifications" ? (
          <NotificationsPage onUnreadChange={setUnread} />
        ) : activeItem.id === "profile" ? (
          <ProfilePage user={user} onUserChange={onUserChange} />
        ) : activeItem.id === "students" ? (
          <StudentsPage
            canCreate={permissions.includes("students.create")}
            canUpdate={permissions.includes("students.update")}
            canDeactivate={permissions.includes("students.delete")}
          />
        ) : activeItem.id === "houses" ? (
          <HousesPage
            canCreate={permissions.includes("houses.create")}
            canUpdate={permissions.includes("houses.update")}
            canDelete={permissions.includes("houses.delete")}
          />
        ) : activeItem.id === "assignments" ? (
          <AssignmentsPage canCreate={permissions.includes("assignments.create")} />
        ) : activeItem.id === "events" ? (
          <EventsPage canManage={permissions.includes("events.manage")} />
        ) : activeItem.id === "attendance" ? (
          <AttendancePage canManage={permissions.includes("attendance.manage")} />
        ) : activeItem.id === "points" ? (
          <PointsPage canManage={permissions.includes("points.manage")} />
        ) : activeItem.id === "analytics" ? (
          <AnalyticsPage />
        ) : activeItem.id === "reports" ? (
          <ReportsPage />
        ) : activeItem.id === "users" ? (
          <UsersPage canManage={permissions.includes("users.manage")} currentUserId={user.id} />
        ) : activeItem.id === "announcements" ? (
          <AnnouncementsPage canManage={permissions.includes("announcements.manage")} />
        ) : activeItem.id === "audit-logs" ? (
          <AuditLogsPage />
        ) : (
          <section className="module-page" aria-labelledby="module-title">
            <h1 id="module-title">{activeItem.label}</h1>
            <p className="module-description">
              This module is scheduled for a following implementation step.
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
