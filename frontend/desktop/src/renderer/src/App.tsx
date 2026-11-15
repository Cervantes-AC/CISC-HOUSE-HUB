import { useEffect, useState } from "react";
import { AppLayout } from "./layouts/AppLayout";
import { WelcomePage } from "./pages/WelcomePage";

export default function App() {
  const [version, setVersion] = useState("Loading version…");

  useEffect(() => {
    void window.desktop.getVersion().then(setVersion).catch((error: unknown) => {
      console.error("Could not read the desktop application version:", error);
      setVersion("Unavailable");
    });
  }, []);

  return (
    <AppLayout version={version}>
      <WelcomePage />
    </AppLayout>
  );
}
