import { lazy } from "react";
import { Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { ProtectedRoute } from "@/routes/ProtectedRoute";
import { AppLayout } from "@/components/AppLayout";
import { AuthLayout } from "@/components/AuthLayout";
import { PublicLayout } from "@/components/PublicLayout";
import { AccessDeniedPage } from "@/pages/AccessDeniedPage";
import { LegalPage } from "@/pages/LegalPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { RootPage } from "@/pages/RootPage";

/**
 * Authed and account screens are loaded on demand: the public landing page
 * should not pay for the dashboard's charts, the roster's forms or the
 * officer-only report tables. Each import becomes its own chunk, and the
 * layouts render a skeleton while it arrives.
 */
const DashboardPage = lazy(() =>
  import("@/pages/DashboardPage").then((module) => ({ default: module.DashboardPage })),
);
const StudentsPage = lazy(() =>
  import("@/pages/StudentsPage").then((module) => ({ default: module.StudentsPage })),
);
const HousesPage = lazy(() =>
  import("@/pages/HousesPage").then((module) => ({ default: module.HousesPage })),
);
const EventsPage = lazy(() =>
  import("@/pages/EventsPage").then((module) => ({ default: module.EventsPage })),
);
const AttendancePage = lazy(() =>
  import("@/pages/AttendancePage").then((module) => ({ default: module.AttendancePage })),
);
const CheckInPage = lazy(() =>
  import("@/pages/CheckInPage").then((module) => ({ default: module.CheckInPage })),
);
const RankingsPage = lazy(() =>
  import("@/pages/RankingsPage").then((module) => ({ default: module.RankingsPage })),
);
const PointsPage = lazy(() =>
  import("@/pages/PointsPage").then((module) => ({ default: module.PointsPage })),
);
const AnnouncementsPage = lazy(() =>
  import("@/pages/AnnouncementsPage").then((module) => ({ default: module.AnnouncementsPage })),
);
const NotificationsPage = lazy(() =>
  import("@/pages/NotificationsPage").then((module) => ({ default: module.NotificationsPage })),
);
const AnalyticsPage = lazy(() =>
  import("@/pages/AnalyticsPage").then((module) => ({ default: module.AnalyticsPage })),
);
const ReportsPage = lazy(() =>
  import("@/pages/ReportsPage").then((module) => ({ default: module.ReportsPage })),
);
const AuditLogsPage = lazy(() =>
  import("@/pages/AuditLogsPage").then((module) => ({ default: module.AuditLogsPage })),
);
const UsersPage = lazy(() =>
  import("@/pages/UsersPage").then((module) => ({ default: module.UsersPage })),
);
const ProfilePage = lazy(() =>
  import("@/pages/ProfilePage").then((module) => ({ default: module.ProfilePage })),
);
const LoginPage = lazy(() =>
  import("@/pages/LoginPage").then((module) => ({ default: module.LoginPage })),
);
const RegisterPage = lazy(() =>
  import("@/pages/RegisterPage").then((module) => ({ default: module.RegisterPage })),
);
const ForgotPasswordPage = lazy(() =>
  import("@/pages/ForgotPasswordPage").then((module) => ({ default: module.ForgotPasswordPage })),
);
const ResetPasswordPage = lazy(() =>
  import("@/pages/ResetPasswordPage").then((module) => ({ default: module.ResetPasswordPage })),
);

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
            {/* Mirrors StudentPolicy::viewAny; students never see the roster. */}
            <Route
              element={<ProtectedRoute allowedRoles={["admin", "house_officer", "faculty"]} />}
            >
              <Route path="students" element={<StudentsPage />} />
            </Route>
            <Route path="houses" element={<HousesPage />} />
            <Route path="events" element={<EventsPage />} />
            <Route path="attendance" element={<AttendancePage />} />
            {/* QR self check-in — students only, mirroring AttendancePolicy::checkIn.
                Hiding it here is UX; Laravel still rejects non-student POSTs. */}
            <Route element={<ProtectedRoute allowedRoles={["student"]} />}>
              <Route path="check-in" element={<CheckInPage />} />
            </Route>
            <Route path="rankings" element={<RankingsPage />} />
            <Route path="points" element={<PointsPage />} />
            <Route path="announcements" element={<AnnouncementsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<ProfilePage />} />

            {/* Officer+ roles for reports */}
            <Route
              element={<ProtectedRoute allowedRoles={["admin", "house_officer", "faculty"]} />}
            >
              <Route path="reports" element={<ReportsPage />} />
            </Route>

            {/* Admin-only audit trail and user management */}
            <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="audit-logs" element={<AuditLogsPage />} />
              <Route path="users" element={<UsersPage />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  );
}
