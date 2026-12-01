import { useEffect, useState } from "react";
import type {
  ApiConnectionStatus,
  DesktopAuthStatus,
  DesktopLoginResult,
} from "../../shared/api";
import { AppLayout } from "./layouts/AppLayout";
import { AdminWorkspace } from "./layouts/AdminWorkspace";
import { LoginPage } from "./pages/LoginPage";

export default function App() {
  const [version, setVersion] = useState("Loading version…");
  const [apiStatus, setApiStatus] = useState<ApiConnectionStatus>({
    status: "checking",
  });
  const [authStatus, setAuthStatus] = useState<
    DesktopAuthStatus | { status: "loading" }
  >({ status: "loading" });

  useEffect(() => {
    const unsubscribeAuthExpired = window.desktop.onAuthExpired(() => {
      setAuthStatus({
        status: "unauthenticated",
        message: "Your administrator session has expired. Please sign in again.",
      });
    });

    void window.desktop.getVersion().then(setVersion).catch((error: unknown) => {
      console.error("Could not read the desktop application version:", error);
      setVersion("Unavailable");
    });

    void window.desktop.checkApiHealth().then(setApiStatus).catch((error: unknown) => {
      console.error("Could not check the Laravel API connection:", error);
      setApiStatus({
        status: "disconnected",
        checkedAt: new Date().toISOString(),
        message: "The API connection could not be verified.",
      });
    });

    void window.desktop.getAuthStatus().then(setAuthStatus).catch(() => {
      setAuthStatus({
        status: "unavailable",
        message: "The administrator session could not be restored.",
      });
    });

    return unsubscribeAuthExpired;
  }, []);

  async function handleLogin(
    email: string,
    password: string,
  ): Promise<DesktopLoginResult> {
    const result = await window.desktop.login(email, password);
    if (result.status === "authenticated") {
      setAuthStatus(result);
    }
    return result;
  }

  async function handleLogout(): Promise<void> {
    try {
      const status = await window.desktop.logout();
      setAuthStatus(status);
    } catch {
      setAuthStatus({
        status: "unauthenticated",
        message:
          "Signed out in this window. The server could not confirm token revocation.",
      });
    }
  }

  return (
    <AppLayout version={version} wide={authStatus.status === "authenticated"}>
      {authStatus.status === "loading" ? (
        <section className="login-card" role="status" aria-live="polite">
          <h1>Restoring secure session…</h1>
          <span className="button-spinner button-spinner--large" aria-hidden="true" />
        </section>
      ) : authStatus.status === "authenticated" ? (
        <AdminWorkspace
          user={authStatus.user}
          permissions={authStatus.permissions}
          onLogout={() => void handleLogout()}
          onUserChange={(user) =>
            setAuthStatus((current) => (current.status === "authenticated" ? { ...current, user } : current))
          }
        />
      ) : (
        <LoginPage
          apiStatus={apiStatus}
          sessionMessage={authStatus.message}
          onLogin={handleLogin}
        />
      )}
    </AppLayout>
  );
}
