import { CiscLogo } from "../components/CiscLogo";
import { HouseRibbon } from "../components/HouseRibbon";
import {
  getVisibleAdminNavigation,
} from "../components/adminNavigation";
import type {
  ApiConnectionStatus,
  DesktopPermission,
  DesktopUser,
} from "../../../shared/api";

interface WelcomePageProps {
  user: DesktopUser;
  permissions: DesktopPermission[];
  apiStatus: ApiConnectionStatus;
  sessionMessage?: string;
  onLogout: () => void;
}

export function WelcomePage({
  user,
  permissions,
  apiStatus,
  sessionMessage,
  onLogout,
}: WelcomePageProps) {
  const navigationItems = getVisibleAdminNavigation(permissions);

  return (
    <section className="welcome-card" aria-labelledby="welcome-title">
      <HouseRibbon />
      <div className="welcome-icon">
        <CiscLogo size={72} />
      </div>
      <p className="eyebrow">ADMINISTRATOR WORKSPACE</p>
      <h1 id="welcome-title">Welcome, {user.full_name}</h1>
      <p className="subtitle">{user.email}</p>
      <div className="welcome-divider" />
      <p className="welcome-message">Administrator access confirmed.</p>
      <p className="welcome-note">
        Your secure administrator session is active.
      </p>
      <nav className="admin-navigation" aria-label="Administrator sections">
        <p className="admin-navigation-title">Authorized sections</p>
        <ul>
          {navigationItems.map((item) => (
            <li key={item.id} data-section={item.id}>
              {item.label}
            </li>
          ))}
        </ul>
      </nav>
      {sessionMessage && (
        <p className="session-notice" role="status">
          {sessionMessage}
        </p>
      )}
      <div
        className={`connection-status connection-status--${apiStatus.status}`}
        role="status"
        aria-live="polite"
      >
        <span className="connection-status-indicator" />
        <span className="connection-status-label">
          API:{" "}
          {apiStatus.status === "checking"
            ? "Checking connection"
            : apiStatus.status === "connected"
              ? "Connected"
              : "Disconnected"}
        </span>
        {apiStatus.status === "disconnected" && (
          <span className="connection-status-message">{apiStatus.message}</span>
        )}
      </div>
      <button className="logout-button" type="button" onClick={onLogout}>
        Sign out
      </button>
    </section>
  );
}
