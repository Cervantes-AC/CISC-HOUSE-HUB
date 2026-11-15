import { HouseMark } from "../components/HouseMark";
import type { ApiConnectionStatus } from "../../../shared/api";

interface WelcomePageProps {
  apiStatus: ApiConnectionStatus;
}

export function WelcomePage({ apiStatus }: WelcomePageProps) {
  const statusLabel =
    apiStatus.status === "checking"
      ? "Checking connection"
      : apiStatus.status === "connected"
        ? "Connected"
        : "Disconnected";

  return (
    <section className="welcome-card" aria-labelledby="welcome-title">
      <div className="welcome-icon">
        <HouseMark />
      </div>
      <p className="eyebrow">ADMINISTRATOR WORKSPACE</p>
      <h1 id="welcome-title">College House Management System</h1>
      <p className="subtitle">Admin Desktop Application</p>
      <div className="welcome-divider" />
      <p className="welcome-message">
        Welcome. Your dedicated desktop workspace is ready.
      </p>
      <p className="welcome-note">
        A focused place to manage the college house community.
      </p>
      <div
        className={`connection-status connection-status--${apiStatus.status}`}
        role="status"
        aria-live="polite"
      >
        <span className="connection-status-indicator" />
        <span className="connection-status-label">
          API: {statusLabel}
        </span>
        {apiStatus.status === "disconnected" && (
          <span className="connection-status-message">{apiStatus.message}</span>
        )}
      </div>
    </section>
  );
}
