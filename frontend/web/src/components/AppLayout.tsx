import { Outlet } from "react-router-dom";

/**
 * Shared responsive shell: header, main content area, footer.
 * Layout is mobile-first (360px) through desktop per the non-functional
 * responsiveness requirement.
 */
export function AppLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary font-bold text-primary-foreground">
            C
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold">CISC House Hub</p>
            <p className="text-xs text-muted-foreground">House Management System</p>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <Outlet />
      </main>

      <footer className="border-t border-border py-4">
        <div className="mx-auto w-full max-w-6xl px-4">
          <p className="text-center text-xs text-muted-foreground">
            Java · Python · Perl — all times shown in Asia/Manila.
          </p>
        </div>
      </footer>
    </div>
  );
}
