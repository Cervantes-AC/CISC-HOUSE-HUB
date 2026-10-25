import { Suspense } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { ArrowLeft, Check } from "lucide-react";
import { RouteFallback } from "@/components/ui/RouteFallback";
import { SYSTEM_BRANDING } from "@/lib/branding";
import { EASE_QUINT } from "@/lib/motion";

const ASSURANCES = [
  "Role-based access — every role sees only what it needs.",
  "An auditable point ledger behind every standing.",
  "Server-validated QR check-in for events.",
];

/**
 * Shell for the account screens: sign in, registration and password recovery.
 *
 * Split layout on wide screens — a dark editorial panel carries the brand, the
 * form column stays quiet and narrow so the task at hand is the only thing
 * competing for attention (web.md §5). No house imagery here: the user's house
 * is not known before sign-in (logo-branding.md §5).
 */
export function AuthLayout() {
  const { pathname } = useLocation();

  return (
    <div className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      <aside className="relative isolate hidden overflow-hidden bg-ink-deep text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-between lg:p-12">
        <div aria-hidden="true" className="tex-aurora pointer-events-none absolute inset-0" />
        <div
          aria-hidden="true"
          className="tex-grid mask-fade-b pointer-events-none absolute inset-0 opacity-[0.14]"
        />
        <div aria-hidden="true" className="tex-grain pointer-events-none absolute inset-0" />

        <Link
          to="/"
          className="relative inline-flex items-center gap-3"
          aria-label={`${SYSTEM_BRANDING.name} home`}
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white ring-1 ring-white/25">
            <img
              src={SYSTEM_BRANDING.logo}
              alt=""
              className="h-8 w-8 object-contain"
              width={32}
              height={32}
            />
          </span>
          <span className="text-base font-semibold tracking-tight">{SYSTEM_BRANDING.name}</span>
        </Link>

        <div className="relative max-w-md">
          <p className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-white/60">
            <span aria-hidden="true" className="h-px w-8 bg-cisc-yellow/70" />
            CISC college house system
          </p>
          <p className="mt-6 text-3xl font-semibold leading-tight tracking-tight">
            House records, events and standings in one place.
          </p>
          <ul className="mt-8 space-y-3">
            {ASSURANCES.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm leading-relaxed text-white/65">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-cisc-yellow" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative font-mono text-[10px] uppercase tracking-[0.18em] text-white/55">
          Times shown in Asia/Manila
        </p>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="flex h-16 items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 lg:invisible"
            aria-label={`${SYSTEM_BRANDING.name} home`}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white ring-1 ring-border">
              <img
                src={SYSTEM_BRANDING.logo}
                alt=""
                className="h-7 w-7 object-contain"
                width={28}
                height={28}
              />
            </span>
            <span className="text-sm font-semibold tracking-tight">{SYSTEM_BRANDING.name}</span>
          </Link>

          <Link
            to="/"
            className="group ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-muted-foreground transition-colors duration-200 ease-quint hover:bg-accent hover:text-foreground"
          >
            <ArrowLeft
              className="h-4 w-4 transition-transform duration-200 ease-quint group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
            Back to home
          </Link>
        </header>

        <main
          id="main-content"
          className="flex flex-1 items-start justify-center px-5 py-8 sm:px-8 sm:py-12 lg:items-center"
          tabIndex={-1}
        >
          <div className="w-full max-w-md">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={pathname}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.24, ease: EASE_QUINT }}
              >
                <Suspense fallback={<RouteFallback />}>
                  <Outlet />
                </Suspense>
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        <footer className="px-5 py-6 sm:px-8">
          <p className="text-center text-xs text-muted-foreground">
            © {new Date().getFullYear()} {SYSTEM_BRANDING.name} · Times shown in Asia/Manila
          </p>
        </footer>
      </div>
    </div>
  );
}
