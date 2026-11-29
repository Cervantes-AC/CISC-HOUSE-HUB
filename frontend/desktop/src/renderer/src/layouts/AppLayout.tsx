import type { ReactNode } from "react";
import { CiscLogo } from "../components/CiscLogo";

interface AppLayoutProps {
  children: ReactNode;
  version: string;
  wide?: boolean;
}

export function AppLayout({ children, version, wide = false }: AppLayoutProps) {
  return (
    <div className={`app-shell${wide ? " app-shell--wide" : ""}`}>
      {/* The signed-in workspace carries the brand in its sidebar. */}
      {!wide && (
        <header className="app-header">
          <div className="brand">
            <CiscLogo size={32} decorative />
            <span className="brand-name">CISC House Hub</span>
          </div>
          <div className="header-label">
            <span className="status-dot" />
            ADMIN DESKTOP
          </div>
        </header>
      )}

      <main className={`app-main${wide ? " app-main--wide" : ""}`}>{children}</main>

      <footer className="app-footer">
        <span>College House Management System</span>
        <span className="version-label">Version {version}</span>
      </footer>
    </div>
  );
}
