import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { BrowserRouter } from "react-router-dom";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AppRoutes } from "@/routes/AppRoutes";

// One shared QueryClient for the app. Sensible defaults for a management
// system: data is considered fresh for a minute, and transient failures are
// retried twice. Auth and validation errors (4xx) are not retried — the same
// request will fail the same way, and a 401 is handled as an expired session.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: (failureCount, error) => {
        const status = (error as { status?: number } | null)?.status;
        if (typeof status === "number" && status >= 400 && status < 500) return false;

        return failureCount < 2;
      },
      refetchOnWindowFocus: false,
      retryOnMount: true,
    },
  },
});

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        {/* `reducedMotion="user"` makes every animation in the app honour the
            OS setting without each component checking it. */}
        <MotionConfig reducedMotion="user">
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </MotionConfig>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
