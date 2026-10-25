import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { SYSTEM_BRANDING } from "@/lib/branding";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/#about", label: "About" },
  { href: "/#houses", label: "Houses" },
  { href: "/#features", label: "Features" },
  { href: "/#standings", label: "Standings" },
];

const FOOTER_LINKS = [
  {
    title: "Explore",
    links: NAV_LINKS.map((link) => ({ ...link, external: false })),
  },
  {
    title: "Account",
    links: [
      { href: "/login", label: "Sign in", external: true },
      { href: "/register", label: "Create account", external: true },
      { href: "/forgot-password", label: "Forgot password", external: true },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy notice", external: true },
      { href: "/terms", label: "Terms of use", external: true },
    ],
  },
];

/** True once the page has scrolled past `threshold`; drives the header lift. */
function useScrolled(threshold = 8) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function onScroll() {
      const next = window.scrollY > threshold;
      setScrolled((previous) => (previous === next ? previous : next));
    }

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);

  return scrolled;
}

/**
 * Shell for the public site: landing page, sign-in, registration and password
 * recovery. Branding follows logo-branding.md §5 (CISC logo + product name
 * only — house crests are never shown before a user's house is known).
 */
export function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname, hash } = useLocation();
  const scrolled = useScrolled();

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
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      <header
        className={cn(
          "sticky top-0 z-40 border-b bg-background/85 backdrop-blur-xl",
          "transition-shadow duration-300 ease-quint",
          scrolled ? "border-border shadow-elev-1" : "border-border/60",
        )}
      >
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-6">
          <Link
            to="/"
            className="group flex items-center gap-2.5"
            aria-label={`${SYSTEM_BRANDING.name} home`}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white ring-1 ring-border transition-shadow duration-200 ease-quint group-hover:shadow-elev-1">
              <img
                src={SYSTEM_BRANDING.logo}
                alt={SYSTEM_BRANDING.logoAlt}
                className="h-7 w-7 object-contain"
                width={28}
                height={28}
              />
            </span>
            <span className="text-sm font-semibold leading-tight tracking-tight sm:text-base">
              {SYSTEM_BRANDING.name}
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Public navigation">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className={cn(
                  "relative px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground",
                  "after:absolute after:inset-x-3 after:bottom-1 after:h-px after:origin-left after:scale-x-0 after:bg-foreground",
                  "after:transition-transform after:duration-200 after:ease-quint hover:after:scale-x-100",
                )}
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-1.5 md:flex">
            <Link
              to="/login"
              className="rounded-full px-4 py-2 text-sm font-medium text-foreground transition-colors duration-200 ease-quint hover:bg-accent"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground shadow-elev-1 transition-colors duration-200 ease-quint hover:bg-primary/90"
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
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border text-foreground transition-colors hover:bg-accent md:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        <AnimatePresence initial={false}>
          {menuOpen && (
            <motion.div
              key="public-mobile-menu"
              id="public-mobile-menu"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="border-t border-border bg-background px-5 pb-5 pt-2 md:hidden"
            >
              <nav className="flex flex-col" aria-label="Public navigation (mobile)">
                {NAV_LINKS.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    className="rounded-lg px-3 py-3 text-sm text-foreground transition-colors hover:bg-accent"
                  >
                    {link.label}
                  </a>
                ))}
              </nav>
              <div className="mt-3 flex flex-col gap-2">
                <Link
                  to="/login"
                  className="rounded-full border border-border px-4 py-2.5 text-center text-sm font-medium transition-colors hover:bg-accent"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="rounded-full bg-primary px-4 py-2.5 text-center text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Create account
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main id="main-content" className="flex-1" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="border-t border-border bg-surface-2">
        <div className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-6 sm:py-16">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
            <div className="max-w-xs space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white ring-1 ring-border">
                  <img
                    src={SYSTEM_BRANDING.logo}
                    alt={SYSTEM_BRANDING.logoAlt}
                    className="h-6 w-6 object-contain"
                    width={24}
                    height={24}
                  />
                </span>
                <span className="text-sm font-semibold tracking-tight">
                  {SYSTEM_BRANDING.name}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {SYSTEM_BRANDING.description}
              </p>
              <p className="text-xs text-muted-foreground">
                Official contact details have not been published yet.
              </p>
            </div>

            {FOOTER_LINKS.map((group) => (
              <nav key={group.title} aria-label={`${group.title} links`}>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-subtle">
                  {group.title}
                </p>
                <ul className="mt-4 space-y-2.5">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      {link.external ? (
                        <Link
                          to={link.href}
                          className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                        >
                          {link.label}
                        </Link>
                      ) : (
                        <a
                          href={link.href}
                          className="group inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
                        >
                          {link.label}
                          <ArrowUpRight
                            className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100"
                            aria-hidden="true"
                          />
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>

          <div className="mt-12 flex flex-col gap-2 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              © {new Date().getFullYear()} {SYSTEM_BRANDING.name}.
            </p>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
              All times shown in Asia/Manila
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
