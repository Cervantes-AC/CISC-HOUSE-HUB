import { Navigate } from "react-router-dom";
import { useAuth } from "@/features/auth/AuthContext";
import { LandingPage } from "@/pages/LandingPage";

/**
 * "/" is the public entry point. A visitor with a restored session goes
 * straight to the dashboard instead of seeing the marketing page again.
 *
 * The landing page is never held behind the session bootstrap: the hero paints
 * immediately and a signed-in visitor is forwarded as soon as the session is
 * known. Waiting here would blank the whole public site behind a spinner and
 * delay first paint for every anonymous visitor.
 */
export function RootPage() {
  const { user } = useAuth();

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return <LandingPage />;
}
