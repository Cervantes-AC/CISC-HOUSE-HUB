import { HouseMark } from "../components/HouseMark";

export function WelcomePage() {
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
    </section>
  );
}
