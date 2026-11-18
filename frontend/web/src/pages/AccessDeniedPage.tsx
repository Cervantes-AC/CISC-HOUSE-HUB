import { Link } from "react-router-dom";
import { ShieldX } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { roleLabel } from "@/lib/roles";

/**
 * 403 destination. Route guards send role-mismatched visitors here; the API
 * remains the authority — a direct request would also fail with 403.
 */
export function AccessDeniedPage() {
  const { user } = useAuth();
  // Only name the role when the session actually carries one, so the sentence
  // never ends up with an empty "(role: )" bracket.
  const role = user ? roleLabel(user.role) : "";

  return (
    <div className="relative isolate overflow-hidden rounded-hero border border-border bg-card p-7 text-center shadow-elev-2">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-destructive/50 to-transparent"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 -z-10 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full bg-destructive/20 blur-3xl"
      />

      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 ring-1 ring-destructive/25">
        <ShieldX className="h-5 w-5 text-destructive" aria-hidden="true" />
      </span>

      <h1 className="mt-5 text-[1.5rem] font-medium leading-tight tracking-[-0.03em] sm:text-[1.75rem]">
        Access denied
      </h1>

      <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
        This page is not available to your account
        {role ? (
          <>
            {" "}
            (role: <span className="font-medium text-foreground">{role}</span>)
          </>
        ) : null}
        . If you believe you need access, ask an administrator to review your role.
      </p>

      <div className="mt-6 flex flex-col gap-2">
        <Link
          to="/dashboard"
          className="inline-flex h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-[0_14px_38px_-18px_var(--primary)] transition-colors hover:bg-primary/92"
        >
          Back to dashboard
        </Link>
        <Link
          to="/"
          className="inline-flex h-11 items-center justify-center rounded-full border border-border bg-surface-2 px-5 text-sm font-medium transition-colors hover:border-primary/45 hover:bg-accent"
        >
          Go to the public site
        </Link>
      </div>
    </div>
  );
}
