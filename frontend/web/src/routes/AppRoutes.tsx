import { Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/features/auth/AuthContext";
import { ProtectedRoute } from "@/routes/ProtectedRoute";
import { AppLayout } from "@/components/AppLayout";
import { LoginPage } from "@/pages/LoginPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { StudentsPage } from "@/pages/StudentsPage";
import { HousesPage } from "@/pages/HousesPage";
import { EventsPage } from "@/pages/EventsPage";
import { AttendancePage } from "@/pages/AttendancePage";
import { RankingsPage } from "@/pages/RankingsPage";
import { AnnouncementsPage } from "@/pages/AnnouncementsPage";
import { NotificationsPage } from "@/pages/NotificationsPage";
import { AuditLogsPage } from "@/pages/AuditLogsPage";
import { ReportsPage } from "@/pages/ReportsPage";

export function AppRoutes() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        {/* Authenticated application shell */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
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

        {/* Catch-all: unauthenticated pages redirect to login */}
        <Route path="*" element={<LoginPage />} />
      </Routes>
    </AuthProvider>
  );
}
