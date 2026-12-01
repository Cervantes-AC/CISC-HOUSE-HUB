import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { LoginPage } from "@/pages/LoginPage";
import { useAuth } from "@/features/auth/AuthContext";
import { ProtectedRoute } from "@/routes/ProtectedRoute";

vi.mock("@/api/client", () => ({
  client: { GET: vi.fn(), POST: vi.fn() },
  resetCsrf: vi.fn(),
}));

import { client } from "@/api/client";

const STUDENT = { id: 5, full_name: "Sam Student", email: "s@test.com", role: "student" };
// What a venue QR sends a signed-out student through (see ProtectedRoute).
const VENUE_LINK = "/check-in?event=42&token=abcd1234ef567890";

function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{pathname + search}</p>;
}

function renderLogin(state?: { from: string }) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[{ pathname: "/login", state }]}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="*" element={<Where />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("where sign-in leads", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(client.GET).mockResolvedValue({ data: undefined, response: new Response() } as never);
    vi.mocked(client.POST).mockResolvedValue({
      data: { data: STUDENT },
      response: new Response(),
    } as never);
  });

  async function signIn() {
    await screen.findByLabelText(/email/i);
    await userEvent.type(screen.getByLabelText(/email/i), "s@test.com");
    await userEvent.type(screen.getByLabelText(/^password$/i), "password");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
  }

  it("returns a student to the scanned check-in link, QR values included", async () => {
    renderLogin({ from: VENUE_LINK });
    await signIn();
    expect(await screen.findByTestId("where")).toHaveTextContent(VENUE_LINK);
  });

  it("goes to the dashboard on a direct visit", async () => {
    renderLogin();
    await signIn();
    expect(await screen.findByTestId("where")).toHaveTextContent("/dashboard");
  });

  it("keeps the destination when the session is restored on the sign-in screen", async () => {
    vi.mocked(client.GET).mockResolvedValue({
      data: { data: STUDENT },
      response: new Response(),
    } as never);
    renderLogin({ from: VENUE_LINK });
    expect(await screen.findByTestId("where")).toHaveTextContent(VENUE_LINK);
  });

  it("does not send the next person to the page someone signed out from", async () => {
    vi.mocked(client.GET).mockResolvedValue({
      data: { data: { ...STUDENT, role: "admin" } },
      response: new Response(),
    } as never);

    function SignOut() {
      const { logout } = useAuth();
      return <button onClick={() => void logout()}>Leave</button>;
    }

    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={["/audit-logs"]}>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route element={<ProtectedRoute />}>
                <Route path="/audit-logs" element={<SignOut />} />
              </Route>
              <Route path="*" element={<Where />} />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await userEvent.click(await screen.findByRole("button", { name: "Leave" }));
    await userEvent.type(await screen.findByLabelText(/email/i), "s@test.com");
    await userEvent.type(screen.getByLabelText(/^password$/i), "password");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByTestId("where")).toHaveTextContent("/dashboard");
  });
});
