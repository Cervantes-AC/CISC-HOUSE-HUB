import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { SYSTEM_BRANDING } from "@/lib/branding";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/#about", label: "About" },
  { href: "/#houses", label: "Houses" },
  { href: "/#features", label: "Features" },
  { href: "/#standings", label: "Standings" },
];

/**
 * Shell for the public site: landing page, sign-in, registration and password
 * recovery. Branding follows logo-branding.md §5 (CISC logo + product name
 * only — no house imagery before sign-in).
 */
export function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname, hash } = useLocation();

  // Close the mobile menu on navigation.
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname, hash]);

  // Scroll to in-page sections when the URL carries a hash (no router support).
  useEffect(() => {
    if (!hash) return;
    const target = document.querySelector(hash);
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [hash, pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4">
          <Link to="/" className="flex items-center gap-2.5" aria-label={`${SYSTEM_BRANDING.name} home`}>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white ring-1 ring-border">
              <img
                src={SYSTEM_BRANDING.logo}
                alt={SYSTEM_BRANDING.logoAlt}
                className="h-7 w-7 object-contain"
                width={28}
                height={28}
              />
            </span>
            <span className="text-sm font-semibold leading-tight sm:text-base">
              {SYSTEM_BRANDING.name}
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Public navigation">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <Link
              to="/login"
              className="rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-accent"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Create account
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="public-mobile-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border md:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        <div
          id="public-mobile-menu"
          hidden={!menuOpen}
          className={cn("border-t border-border bg-background px-4 pb-4 pt-2 md:hidden")}
        >
          <nav className="flex flex-col" aria-label="Public navigation (mobile)">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="rounded-md px-3 py-2.5 text-sm text-foreground hover:bg-accent"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="mt-3 flex flex-col gap-2">
            <Link
              to="/login"
              className="rounded-lg border border-border px-4 py-2.5 text-center text-sm font-medium"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-primary px-4 py-2.5 text-center text-sm font-medium text-primary-foreground"
            >
              Create account
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="border-t border-border bg-muted/30">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-white ring-1 ring-border">
                <img
                  src={SYSTEM_BRANDING.logo}
                  alt={SYSTEM_BRANDING.logoAlt}
                  className="h-6 w-6 object-contain"
                  width={24}
                  height={24}
                />
              </span>
              <span className="text-sm font-semibold">{SYSTEM_BRANDING.name}</span>
            </div>
            <p className="max-w-xs text-xs text-muted-foreground">{SYSTEM_BRANDING.description}</p>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Explore
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className="text-muted-foreground hover:text-foreground">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Account
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/login" className="text-muted-foreground hover:text-foreground">
                  Sign in
                </Link>
              </li>
              <li>
                <Link to="/register" className="text-muted-foreground hover:text-foreground">
                  Create account
                </Link>
              </li>
              <li>
                <Link to="/forgot-password" className="text-muted-foreground hover:text-foreground">
                  Forgot password
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Legal
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/privacy" className="text-muted-foreground hover:text-foreground">
                  Privacy notice
                </Link>
              </li>
              <li>
                <Link to="/terms" className="text-muted-foreground hover:text-foreground">
                  Terms of use
                </Link>
              </li>
            </ul>
            <p className="mt-4 text-xs text-muted-foreground">
              Official contact details have not been published yet.
            </p>
          </div>
        </div>
        <div className="border-t border-border py-4">
          <p className="text-center text-xs text-muted-foreground">
            © {new Date().getFullYear()} {SYSTEM_BRANDING.name}. All times shown in Asia/Manila.
          </p>
        </div>
      </footer>
    </div>
  );
}
