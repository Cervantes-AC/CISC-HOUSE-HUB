import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Compass, LayoutDashboard } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { SYSTEM_BRANDING } from "@/lib/branding";

/**
 * Public 404. It sits inside `PublicLayout`, so the header, footer and legal
 * links stay reachable — a lost visitor is never trapped on a dead end.
 *
 * The actions adapt to the session: a signed-in user gets a dashboard link
 * (the route guard already knows who they are), a visitor gets the public
 * landing page and sign-in. No request is made here.
 */
export function NotFoundPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <div className="relative isolate mx-auto flex w-full max-w-2xl flex-col items-start px-5 py-20 sm:px-6 sm:py-28">
      <div
        aria-hidden="true"
        className="tex-halo pointer-events-none absolute -left-24 -top-24 -z-10 h-72 w-72 opacity-40"
      />

      <SectionLabel>Error 404</SectionLabel>

      <p
        aria-hidden="true"
        className="mt-7 font-mono text-[4.5rem] font-extralight leading-[0.85] tracking-[-0.06em] text-foreground/10 sm:text-[6.5rem]"
      >
        404
      </p>

      <h1 className="mt-4 text-[2rem] font-medium leading-[1.08] tracking-[-0.03em] sm:text-[2.6rem]">
        This page does not exist
      </h1>
      <p className="mt-3 max-w-lg text-base leading-relaxed text-muted-foreground">
        The address may have been mistyped, or the page may have moved. Nothing was lost — your
        account and records are unaffected.
      </p>
      <p className="mt-4 inline-flex max-w-full rounded-full border border-border bg-surface-2 px-3 py-1 font-mono text-[11px] text-ink-subtle">
        <span className="truncate">{location.pathname}</span>
      </p>

      <div className="mt-9 flex flex-wrap items-center gap-3">
        {user ? (
          <Link
            to="/dashboard"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-[0_14px_38px_-18px_var(--primary)] transition-colors duration-200 ease-quint hover:bg-primary/92"
          >
            <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
            Go to dashboard
          </Link>
        ) : (
          <Link
            to="/"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-[0_14px_38px_-18px_var(--primary)] transition-colors duration-200 ease-quint hover:bg-primary/92"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            Go to the public site
          </Link>
        )}

        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-surface-2 px-5 text-sm font-medium transition-colors duration-200 ease-quint hover:border-primary/45 hover:bg-accent"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Go back
        </button>

        {!user && (
          <Link
            to="/login"
            className="inline-flex h-11 items-center rounded-full px-4 text-sm font-medium text-primary underline-offset-4 transition-colors hover:underline"
          >
            Sign in
          </Link>
        )}
      </div>

      <div className="relative mt-12 w-full pt-4">
        <span aria-hidden="true" className="rule-fade absolute inset-x-0 top-0 h-px" />
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
          {SYSTEM_BRANDING.name}
        </p>
      </div>
    </div>
  );
}
