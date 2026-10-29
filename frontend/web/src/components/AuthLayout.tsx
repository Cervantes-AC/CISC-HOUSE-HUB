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
    <div className="relative isolate min-h-screen lg:grid lg:grid-cols-[minmax(0,1.06fr)_minmax(0,0.94fr)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      {/* ── Editorial column ───────────────────────────────────────────── */}
      <aside className="relative hidden overflow-hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-between lg:border-r lg:border-border lg:bg-surface-2 lg:p-12 xl:p-16">
        <div aria-hidden="true" className="tex-aurora pointer-events-none absolute inset-0" />
        <div
          aria-hidden="true"
          className="tex-grid mask-fade-b pointer-events-none absolute inset-0 opacity-[0.07]"
        />
        <div aria-hidden="true" className="tex-grain pointer-events-none absolute inset-0" />
        <HouseRibbon className="absolute inset-x-0 top-0" />

        <Link to="/" className="group relative mt-4 inline-flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-tile-light shadow-elev-1 transition-shadow duration-200 ease-quint group-hover:shadow-elev-2">
            <img
              src={SYSTEM_BRANDING.logo}
              alt=""
              className="h-8 w-8 object-contain"
              width={32}
              height={32}
            />
          </span>
          <span className="flex flex-col">
            <span className="text-sm font-medium tracking-tight text-foreground">
              {SYSTEM_BRANDING.name}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-subtle">
              College house system
            </span>
          </span>
        </Link>

        <div className="relative max-w-lg">
          <p className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-primary">
            <HouseRibbon size="h-1" className="w-8" />
            Membership
          </p>
          <p className="mt-7 text-[2.4rem] font-medium leading-[1.06] tracking-[-0.03em] text-foreground xl:text-[2.85rem]">
            House records, events and standings in <span className="text-primary">one place.</span>
          </p>

          <ol className="mt-10 border-t border-border">
            {ASSURANCES.map((item, index) => (
              <li
                key={item}
                className="flex items-start gap-4 border-b border-border py-4 text-sm leading-relaxed text-muted-foreground"
              >
                <span
                  aria-hidden="true"
                  className="tabular mt-px font-mono text-[11px] tracking-[0.16em] text-primary"
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                {item}
              </li>
            ))}
          </ol>
        </div>

        <p className="relative font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
          Times shown in Asia/Manila
        </p>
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
            className="group ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-muted-foreground transition-colors duration-200 ease-quint hover:bg-foreground/5 hover:text-foreground"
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
          <p className="text-center font-mono text-[10px] uppercase tracking-[0.16em] text-ink-subtle">
            © {new Date().getFullYear()} {SYSTEM_BRANDING.name}
          </p>
        </footer>
      </div>
    </div>
  );
}
