import { useState } from "react";
import type { DesktopPermission, DesktopUser } from "../../../shared/api";
import { getVisibleAdminNavigation } from "../components/adminNavigation";
import { AssignmentsPage } from "../pages/AssignmentsPage";
import { AnnouncementsPage } from "../pages/AnnouncementsPage";
import { AuditLogsPage } from "../pages/AuditLogsPage";
import { AttendancePage } from "../pages/AttendancePage";
import { EventsPage } from "../pages/EventsPage";
import { PointsPage } from "../pages/PointsPage";
import { ReportsPage } from "../pages/ReportsPage";
import { UsersPage } from "../pages/UsersPage";
import { HousesPage } from "../pages/HousesPage";
import { StudentsPage } from "../pages/StudentsPage";

interface AdminWorkspaceProps {
  user: DesktopUser;
  permissions: DesktopPermission[];
  onLogout: () => void;
}

export function AdminWorkspace({
  user,
  permissions,
  onLogout,
}: AdminWorkspaceProps) {
  const navigation = getVisibleAdminNavigation(permissions);
  const [activeSection, setActiveSection] = useState("students");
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
        <div className="workspace-identity">
          <span className="workspace-user">{user.full_name}</span>
          <span className="workspace-email">{user.email}</span>
        </div>
        <nav aria-label="Administrator sections">
          <ul>
            {navigation.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={`workspace-nav-item${item.id === activeItem.id ? " is-active" : ""}`}
                  aria-current={item.id === activeItem.id ? "page" : undefined}
                  onClick={() => setActiveSection(item.id)}
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <button className="workspace-signout" type="button" onClick={onLogout}>
          Sign out
        </button>
      </aside>
      <div className="workspace-content">
        {activeItem.id === "students" ? (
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
            <p className="eyebrow">ADMINISTRATION</p>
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
