import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { BackToTop } from "@/components/ui/BackToTop";
import { HouseRibbon } from "@/components/ui/HouseRibbon";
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
          "sticky top-0 z-40 bg-background/85 backdrop-blur-xl",
          "transition-colors duration-300 ease-quint",
          scrolled ? "border-b border-border shadow-elev-1" : "border-b border-transparent",
        )}
      >
        <HouseRibbon />
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-6">
          <Link to="/" className="group flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-tile-light shadow-elev-1 transition-shadow duration-200 ease-quint group-hover:shadow-elev-2">
              <img
                src={SYSTEM_BRANDING.logo}
                alt=""
                className="h-7 w-7 object-contain"
                width={28}
                height={28}
              />
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-medium leading-tight tracking-tight sm:text-[0.9rem]">
                {SYSTEM_BRANDING.name}
              </span>
              <span className="hidden font-mono text-[9px] uppercase tracking-[0.2em] text-ink-subtle sm:block">
                College house system
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-0.5 md:flex" aria-label="Public navigation">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="rounded-full px-3.5 py-2 text-sm text-muted-foreground transition-colors duration-200 ease-quint hover:bg-foreground/5 hover:text-foreground"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-1.5 md:flex">
            <Link
              to="/login"
              className="rounded-full px-4 py-2 text-sm font-medium text-foreground transition-colors duration-200 ease-quint hover:bg-foreground/5"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground shadow-[0_10px_24px_-14px_rgb(27_107_58_/_0.9)] transition-colors duration-200 ease-quint hover:bg-primary/92"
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
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-elev-1 transition-colors hover:bg-surface-2 md:hidden"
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
              className="border-t border-border px-5 pb-5 pt-3 md:hidden"
            >
              <nav className="flex flex-col" aria-label="Public navigation (mobile)">
                {NAV_LINKS.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    className="rounded-xl px-3 py-3 text-sm text-foreground transition-colors hover:bg-foreground/5"
                  >
                    {link.label}
                  </a>
                ))}
              </nav>
              <div className="mt-3 flex flex-col gap-2">
                <Link
                  to="/login"
                  className="rounded-full border border-border bg-card px-4 py-2.5 text-center text-sm font-medium shadow-elev-1 transition-colors hover:bg-surface-2"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="rounded-full bg-primary px-4 py-2.5 text-center text-sm font-medium text-primary-foreground shadow-[0_10px_24px_-14px_rgb(27_107_58_/_0.9)] transition-colors hover:bg-primary/92"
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

      <footer className="relative border-t border-border bg-surface-2">
        <div className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-6 sm:py-16">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
            <div className="max-w-xs space-y-3.5">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-tile-light">
                  <img
                    src={SYSTEM_BRANDING.logo}
                    alt={SYSTEM_BRANDING.logoAlt}
                    className="h-6 w-6 object-contain"
                    width={24}
                    height={24}
                  />
                </span>
                <span className="text-sm font-medium tracking-tight">{SYSTEM_BRANDING.name}</span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {SYSTEM_BRANDING.description}
              </p>
              <p className="text-xs text-ink-subtle">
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

          <div className="relative mt-12 flex flex-col gap-2 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <span aria-hidden="true" className="rule-fade absolute inset-x-0 top-0 h-px" />
            <p className="text-xs text-muted-foreground">
              © {new Date().getFullYear()} {SYSTEM_BRANDING.name}.
            </p>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
              All times shown in Asia/Manila
            </p>
          </div>
        </div>
      </footer>

      <BackToTop />
    </div>
  );
}
