import { useState } from "react";
import type { DesktopPermission, DesktopUser } from "../../../shared/api";
import { getVisibleAdminNavigation } from "../components/adminNavigation";
import { StudentsPage } from "../pages/StudentsPage";

interface AdminWorkspaceProps {
  user: DesktopUser;
  permissions: DesktopPermission[];
  onLogout: () => void;
}

export function AdminWorkspace({ user, permissions, onLogout }: AdminWorkspaceProps) {
  const navigation = getVisibleAdminNavigation(permissions);
  const [activeSection, setActiveSection] = useState<string>("students");
  const activeItem = navigation.find((item) => item.id === activeSection) ?? navigation[0];

  return (
    <div className="admin-workspace">
      <aside className="workspace-sidebar">
        <p className="workspace-user">{user.full_name}</p>
        <nav aria-label="Administrator sections">
          <ul>
            {navigation.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={item.id === activeItem?.id ? "workspace-nav-item is-active" : "workspace-nav-item"}
                  aria-current={item.id === activeItem?.id ? "page" : undefined}
                  onClick={() => setActiveSection(item.id)}
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <button className="workspace-signout" type="button" onClick={onLogout}>Sign out</button>
      </aside>
      <div className="workspace-content">
        {activeItem?.id === "students" ? (
          <StudentsPage />
        ) : (
          <section className="module-page">
            <p className="eyebrow">ADMINISTRATION</p>
            <h1>{activeItem?.label ?? "Administrator workspace"}</h1>
            <p className="module-description">
              This desktop module is scheduled for a following implementation step.
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
