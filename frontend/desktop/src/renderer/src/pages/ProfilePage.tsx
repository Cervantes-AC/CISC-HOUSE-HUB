import { useState } from "react";
import type { FormEvent } from "react";
import type { DesktopUser } from "../../../shared/api";

interface ProfilePageProps {
  user: DesktopUser;
  onUserChange: (user: DesktopUser) => void;
}

type Notice = { tone: "ok" | "err"; text: string } | null;

function reason(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

/** The signed-in administrator's own account. The email and role are set by another administrator. */
export function ProfilePage({ user, onUserChange }: ProfilePageProps) {
  const [name, setName] = useState(user.full_name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameNotice, setNameNotice] = useState<Notice>(null);
  const [savingName, setSavingName] = useState(false);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordNotice, setPasswordNotice] = useState<Notice>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  async function saveName(event: FormEvent) {
    event.preventDefault();
    setNameNotice(null);
    if (name.trim().length < 2) {
      setNameError("Enter your full name.");
      return;
    }
    setNameError(null);
    setSavingName(true);
    try {
      const updated = await window.desktop.updateProfile(name.trim());
      onUserChange(updated);
      setName(updated.full_name);
      setNameNotice({ tone: "ok", text: "Name saved." });
    } catch (error) {
      setNameNotice({ tone: "err", text: reason(error, "Your name could not be saved.") });
    } finally {
      setSavingName(false);
    }
  }

  async function savePassword(event: FormEvent) {
    event.preventDefault();
    setPasswordNotice(null);
    if (!current) return setPasswordError("Enter your current password.");
    if (next.length < 8 || !/[A-Za-z]/.test(next) || !/\d/.test(next)) {
      return setPasswordError("Use at least 8 characters, with a letter and a number.");
    }
    if (next !== confirmation) return setPasswordError("Passwords do not match.");
    if (next === current) return setPasswordError("Choose a password you have not used just now.");
    setPasswordError(null);
    setSavingPassword(true);
    try {
      await window.desktop.changePassword({ current_password: current, password: next, password_confirmation: confirmation });
      setCurrent("");
      setNext("");
      setConfirmation("");
      setPasswordNotice({ tone: "ok", text: "Your password has been changed. Other devices were signed out." });
    } catch (error) {
      setPasswordNotice({ tone: "err", text: reason(error, "The password could not be changed.") });
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <section className="module-page" aria-labelledby="profile-title">
      <header className="module-heading">
        <div>
          <h1 id="profile-title">Profile</h1>
          <p className="module-description">Your name and password. Your email and role are set by an administrator.</p>
        </div>
      </header>

      <dl className="profile-details">
        <div><dt>Email</dt><dd>{user.email}</dd></div>
        <div><dt>Role</dt><dd>Administrator</dd></div>
      </dl>

      <form className="student-form" onSubmit={(event) => void saveName(event)} noValidate>
        <div className="student-form-heading"><h2>Name</h2></div>
        <div className="student-form-grid">
          <label>Full name<input value={name} maxLength={150} autoComplete="name" onChange={(event) => setName(event.target.value)} /></label>
        </div>
        {nameError && <p className="module-error" role="alert">{nameError}</p>}
        {nameNotice && <p className={nameNotice.tone === "ok" ? "module-notice" : "module-error"} role={nameNotice.tone === "ok" ? "status" : "alert"}>{nameNotice.text}</p>}
        <div className="student-form-actions"><button className="primary-button" type="submit" disabled={savingName}>{savingName ? "Saving…" : "Save name"}</button></div>
      </form>

      <form className="student-form" onSubmit={(event) => void savePassword(event)} noValidate>
        <div className="student-form-heading"><h2>Change password</h2></div>
        <p className="module-description">You stay signed in on this computer. Every other device is signed out.</p>
        <div className="student-form-grid">
          <label>Current password<input type="password" autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} /></label>
          <label>New password<input type="password" autoComplete="new-password" value={next} onChange={(event) => setNext(event.target.value)} /></label>
          <label>Confirm new password<input type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label>
        </div>
        {passwordError && <p className="module-error" role="alert">{passwordError}</p>}
        {passwordNotice && <p className={passwordNotice.tone === "ok" ? "module-notice" : "module-error"} role={passwordNotice.tone === "ok" ? "status" : "alert"}>{passwordNotice.text}</p>}
        <div className="student-form-actions"><button className="primary-button" type="submit" disabled={savingPassword}>{savingPassword ? "Changing…" : "Change password"}</button></div>
      </form>
    </section>
  );
}
