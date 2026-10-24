import { Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/features/auth/AuthContext";
import { ProtectedRoute } from "./ProtectedRoute";
import { AppLayout } from "@/components/AppLayout";
import { LoginPage } from "@/pages/LoginPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { StudentsPage } from "@/pages/StudentsPage";
import { NotFoundPage } from "@/pages/NotFoundPage";

/**
 * Application routes (Phase 9).
 *
 * - `/login` is public.
 * - Protected routes wrap in AuthProvider → ProtectedRoute → AppLayout.
 * - Role restrictions are UX only; Laravel is the authorization boundary.
 */
export function AppRoutes() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="students" element={<StudentsPage />} />
            <Route path="houses" element={<Placeholder title="Houses" />} />
            <Route path="events" element={<Placeholder title="Events" />} />
            <Route path="attendance" element={<Placeholder title="Attendance" />} />
            <Route path="rankings" element={<Placeholder title="Rankings" />} />
            <Route
              path="reports"
              element={
                <ProtectedRoute allowedRoles={["admin", "house_officer", "faculty"]}>
                  <Placeholder title="Reports" />
                </ProtectedRoute>
              }
            />
            <Route path="announcements" element={<Placeholder title="Announcements" />} />
            <Route path="notifications" element={<Placeholder title="Notifications" />} />
            <Route
              path="audit-logs"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <Placeholder title="Audit Logs" />
                </ProtectedRoute>
              }
            />
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AuthProvider>
  );
}

function Placeholder({ title }: { title: string }) {
  return (
    <div>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Coming in Phase 9b — screens and forms for this module.
      </p>
    </div>
  );
}
