import { Suspense } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { RouteFallback } from "@/components/ui/RouteFallback";
import { HouseRibbon } from "@/components/ui/HouseRibbon";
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
 * A warm paper canvas split by a hairline. The left column is editorial —
 * brand, one line of intent, three assurances set as numbered rows on ruled
 * ground — and the house ribbon runs across its head so the three colours are
 * present before anyone has signed in. The form column is deliberately
 * quieter: one white sheet, one narrow measure, nothing competing with the
 * task (web.md §5). No house imagery or crests here — the user's house is not
 * known before sign-in (logo-branding.md §5).
 */
export function AuthLayout() {
  const { pathname } = useLocation();

  return (
    <div className="relative isolate min-h-screen lg:grid lg:grid-cols-2">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      {/* ── Field column ───────────────────────────────────────────────── */}
      <aside className="relative hidden bg-field text-field-ink lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <Link to="/" className="inline-flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-tile-light">
            <img
              src={SYSTEM_BRANDING.logo}
              alt=""
              className="h-9 w-9 object-contain"
              width={36}
              height={36}
            />
          </span>
          <span className="font-display text-lg font-bold">{SYSTEM_BRANDING.name}</span>
        </Link>

        <div className="max-w-lg">
          <HouseRibbon size="h-1.5" className="mb-8 w-24" />
          <p className="font-display text-[2.5rem] font-bold leading-[1.08] xl:text-[3rem]">
            Three houses. One record of every event and point.
          </p>
          <ul className="mt-8 space-y-3">
            {ASSURANCES.map((item) => (
              <li key={item} className="flex items-start gap-3 text-field-dim">
                <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rotate-45 bg-cisc-yellow" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-sm text-field-dim">Times shown in Asia/Manila</p>
      </aside>

      {/* ── Form column ────────────────────────────────────────────────── */}
      <div className="relative flex min-h-screen flex-col lg:bg-card">
        <header className="flex h-16 items-center justify-between gap-4 px-5 sm:px-8">
          <Link to="/" className="flex items-center gap-2.5 lg:invisible">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-tile-light">
              <img
                src={SYSTEM_BRANDING.logo}
                alt=""
                className="h-7 w-7 object-contain"
                width={28}
                height={28}
              />
            </span>
            <span className="text-sm font-medium tracking-tight">{SYSTEM_BRANDING.name}</span>
          </Link>

          <Link
            to="/"
            className="group ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors duration-200 ease-quint hover:bg-foreground/5 hover:text-foreground"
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
          <div className="w-full max-w-[26.5rem]">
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
          <p className="text-center text-[13px] font-semibold text-ink-subtle">
            © {new Date().getFullYear()} {SYSTEM_BRANDING.name}
          </p>
        </footer>
      </div>
    </div>
  );
}
