import type { ReactNode } from "react";
import { HouseMark } from "../components/HouseMark";

interface AppLayoutProps {
  children: ReactNode;
  version: string;
}

export function AppLayout({ children, version }: AppLayoutProps) {
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <div className="brand-mark">
            <HouseMark />
          </div>
          <span className="brand-name">CISC House Hub</span>
        </div>
        <div className="header-label">
          <span className="status-dot" />
          ADMIN DESKTOP
        </div>
      </header>

      <main className="app-main">{children}</main>

      <footer className="app-footer">
        <span>College House Management System</span>
        <span className="version-label">Version {version}</span>
      </footer>
    </div>
  );
}
