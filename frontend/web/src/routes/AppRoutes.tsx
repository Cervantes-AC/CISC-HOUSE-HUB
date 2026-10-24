import { Route, Routes } from "react-router-dom";
import { AppLayout } from "../components/AppLayout";
import { HomePage } from "../pages/HomePage";
import { NotFoundPage } from "../pages/NotFoundPage";

/**
 * Application routes.
 *
 * Phase 1 ships only the public shell (home + 404). Protected, role-aware
 * routes (students, houses, events, attendance, points, reports, audit) are
 * added in later phases behind an auth guard — remember that React route
 * guards are UX only; Laravel is the real authorization boundary.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
