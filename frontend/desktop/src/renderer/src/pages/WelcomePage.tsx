import { HouseMark } from "../components/HouseMark";
import type { ApiConnectionStatus, DesktopUser } from "../../../shared/api";

interface WelcomePageProps {
  user: DesktopUser;
  apiStatus: ApiConnectionStatus;
  sessionMessage?: string;
  onLogout: () => void;
}

export function WelcomePage({
  user,
  apiStatus,
  sessionMessage,
  onLogout,
}: WelcomePageProps) {

  return (
    <section className="welcome-card" aria-labelledby="welcome-title">
      <div className="welcome-icon">
        <HouseMark />
      </div>
      <p className="eyebrow">ADMINISTRATOR WORKSPACE</p>
      <h1 id="welcome-title">Welcome, {user.full_name}</h1>
      <p className="subtitle">{user.email}</p>
      <div className="welcome-divider" />
      <p className="welcome-message">Administrator access confirmed.</p>
      <p className="welcome-note">
        Your secure administrator session is active.
      </p>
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
