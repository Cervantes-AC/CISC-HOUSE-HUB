import { Navigate } from "react-router-dom";
import { useAuth } from "@/features/auth/AuthContext";
import { LandingPage } from "@/pages/LandingPage";

/**
 * "/" is the public entry point. A visitor with a restored session goes
 * straight to the dashboard instead of seeing the marketing page again.
 */
export function RootPage() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-live="polite">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <span className="ml-2 text-sm text-muted-foreground">Checking session…</span>
      </div>
    );
  }

  return user ? <Navigate to="/dashboard" replace /> : <LandingPage />;
}
