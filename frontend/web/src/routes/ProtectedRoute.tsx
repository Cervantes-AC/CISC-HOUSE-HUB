import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/features/auth/AuthContext";
import type { AuthUser } from "@/features/auth/AuthContext";
import type { ReactNode } from "react";

/**
 * Route guard — redirects unauthenticated users to /login and role-mismatched
 * users to /access-denied. This is a UX convenience only; Laravel is the real
 * authorization boundary (web.md §3.2, security-checklist §2).
 *
 * When used as a `<Route element={...}>` wrapper it renders `<Outlet />`.
 * When used as an inline component with children it renders the children.
 */
interface Props {
  allowedRoles?: AuthUser["role"][];
  children?: ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: Props) {
  const { user, loading, signedOut } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div
        className="flex min-h-[60vh] items-center justify-center"
        role="status"
        aria-live="polite"
      >
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <span className="ml-2 text-sm text-muted-foreground">Checking session…</span>
      </div>
    );
  }

  if (!user) {
    // Remember the requested page so sign-in can return there. The query string
    // is part of the destination: a venue QR opens /check-in?event=…&token=…,
    // and dropping it would strand a signed-out student on an empty form.
    // After a deliberate sign-out the next person may be someone else, so the
    // page being left is forgotten. An expired session still returns to it.
    const state = signedOut ? undefined : { from: `${location.pathname}${location.search}` };

    return <Navigate to="/login" replace state={state} />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/access-denied" replace />;
  }

  return <>{children ?? <Outlet />}</>;
}
