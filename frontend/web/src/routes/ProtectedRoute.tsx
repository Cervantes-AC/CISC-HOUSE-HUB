import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@/features/auth/AuthContext";
import type { AuthUser } from "@/features/auth/AuthContext";
import type { ReactNode } from "react";

/**
 * Route guard — redirects unauthenticated users to /login and optionally
 * restricts access by role. This is a UX convenience only; Laravel is the
 * real authorization boundary (web.md §3.2, security-checklist §2).
 *
 * When used as a `<Route element={...}>` wrapper it renders `<Outlet />`.
 * When used as an inline component with children it renders the children.
 */
interface Props {
  allowedRoles?: AuthUser["role"][];
  children?: ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: Props) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12" role="status" aria-live="polite">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="ml-2 text-muted-foreground">Checking session…</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return <>{children ?? <Outlet />}</>;
}
