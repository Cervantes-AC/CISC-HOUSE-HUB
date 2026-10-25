import { Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { ProtectedRoute } from "@/routes/ProtectedRoute";
import { AppLayout } from "@/components/AppLayout";
import { AuthLayout } from "@/components/AuthLayout";
import { PublicLayout } from "@/components/PublicLayout";
import { AccessDeniedPage } from "@/pages/AccessDeniedPage";
import { AnnouncementsPage } from "@/pages/AnnouncementsPage";
import { AttendancePage } from "@/pages/AttendancePage";
import { AuditLogsPage } from "@/pages/AuditLogsPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { EventsPage } from "@/pages/EventsPage";
import { ForgotPasswordPage } from "@/pages/ForgotPasswordPage";
import { HousesPage } from "@/pages/HousesPage";
import { LegalPage } from "@/pages/LegalPage";
import { LoginPage } from "@/pages/LoginPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { NotificationsPage } from "@/pages/NotificationsPage";
import { RankingsPage } from "@/pages/RankingsPage";
import { RegisterPage } from "@/pages/RegisterPage";
import { ReportsPage } from "@/pages/ReportsPage";
import { ResetPasswordPage } from "@/pages/ResetPasswordPage";
import { RootPage } from "@/pages/RootPage";
import { StudentsPage } from "@/pages/StudentsPage";

export function AppRoutes() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public site: landing page and the legal pages linked from the footer */}
        <Route element={<PublicLayout />}>
          <Route index element={<RootPage />} />
          <Route path="privacy" element={<LegalPage kind="privacy" />} />
          <Route path="terms" element={<LegalPage kind="terms" />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Account screens */}
        <Route element={<AuthLayout />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route path="access-denied" element={<AccessDeniedPage />} />
        </Route>

        {/* Authenticated application shell */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="students" element={<StudentsPage />} />
            <Route path="houses" element={<HousesPage />} />
            <Route path="events" element={<EventsPage />} />
            <Route path="attendance" element={<AttendancePage />} />
            <Route path="rankings" element={<RankingsPage />} />
            <Route path="announcements" element={<AnnouncementsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />

            {/* Officer+ roles for reports */}
            <Route element={<ProtectedRoute allowedRoles={["admin", "house_officer", "faculty"]} />}>
              <Route path="reports" element={<ReportsPage />} />
            </Route>

            {/* Admin-only audit trail */}
            <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
              <Route path="audit-logs" element={<AuditLogsPage />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  );
}
