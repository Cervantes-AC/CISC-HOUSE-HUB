import { useEffect, useState } from "react";
import type { ApiConnectionStatus } from "../../shared/api";
import { AppLayout } from "./layouts/AppLayout";
import { WelcomePage } from "./pages/WelcomePage";

export default function App() {
  const [version, setVersion] = useState("Loading version…");
  const [apiStatus, setApiStatus] = useState<ApiConnectionStatus>({
    status: "checking",
  });

  useEffect(() => {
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
  }, []);

  return (
    <AppLayout version={version}>
      <WelcomePage apiStatus={apiStatus} />
    </AppLayout>
  );
}
