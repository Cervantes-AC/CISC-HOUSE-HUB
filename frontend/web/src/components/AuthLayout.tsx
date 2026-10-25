import { Link, Outlet } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { SYSTEM_BRANDING } from "@/lib/branding";

/**
 * Shell for the account screens: sign in, registration and password recovery.
 * Deliberately narrow — no application chrome, so the task at hand is the only
 * thing competing for attention (web.md §5).
 */
export function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-muted/30 text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      <header className="border-b border-border bg-background">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4">
          <Link to="/" className="flex items-center gap-2.5" aria-label={`${SYSTEM_BRANDING.name} home`}>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white ring-1 ring-border">
              <img
                src={SYSTEM_BRANDING.logo}
                alt=""
                className="h-7 w-7 object-contain"
                width={28}
                height={28}
              />
            </span>
            <span className="text-sm font-semibold sm:text-base">{SYSTEM_BRANDING.name}</span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to home
          </Link>
        </div>
      </header>

      <main
        id="main-content"
        className="flex flex-1 items-start justify-center px-4 py-10 sm:items-center"
        tabIndex={-1}
      >
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </main>

      <footer className="border-t border-border bg-background py-4">
        <p className="text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} {SYSTEM_BRANDING.name} · Times shown in Asia/Manila
        </p>
      </footer>
    </div>
  );
}
