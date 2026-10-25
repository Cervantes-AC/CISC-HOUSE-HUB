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

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-6 text-center shadow-sm">
      <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10">
        <ShieldX className="h-6 w-6 text-destructive" aria-hidden="true" />
      </span>

      <h1 className="text-xl font-semibold tracking-tight">Access denied</h1>

      <p className="text-sm text-muted-foreground">
        This page is not available to your account
        {user ? (
          <>
            {" "}
            (role: <span className="font-medium text-foreground">{roleLabel(user.role)}</span>)
          </>
        ) : null}
        . If you believe you need access, ask an administrator to review your role.
      </p>

      <div className="flex flex-col gap-2 pt-2">
        <Link
          to="/dashboard"
          className="inline-flex h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Back to dashboard
        </Link>
        <Link
          to="/"
          className="inline-flex h-11 items-center justify-center rounded-lg border border-border px-5 text-sm font-medium hover:bg-accent"
        >
          Go to the public site
        </Link>
      </div>
    </div>
  );
}
