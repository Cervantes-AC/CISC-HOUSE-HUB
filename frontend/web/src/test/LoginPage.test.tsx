import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "@/features/auth/AuthContext";
import { LoginPage } from "@/pages/LoginPage";

vi.mock("@/api/client", () => ({
  client: {
    GET: vi.fn().mockResolvedValue({ data: undefined, error: undefined, response: new Response() }),
    POST: vi.fn(),
  },
  resetCsrf: vi.fn(),
}));

import { client } from "@/api/client";

function renderWithProviders(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <AuthProvider>{ui}</AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("LoginPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders email and password fields", () => {
    renderWithProviders(<LoginPage />);
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /sign in/i })).toBeInTheDocument();
  });

  it("shows error message on 401 login", async () => {
    vi.mocked(client.POST).mockResolvedValue({
      data: { message: "Invalid credentials." },
      error: undefined,
      response: new Response(null, { status: 401 }),
    } as never);

    renderWithProviders(<LoginPage />);
    await userEvent.type(screen.getByLabelText(/email/i), "bad@test.com");
    await userEvent.type(screen.getByLabelText(/password/i), "wrong");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText("Invalid credentials.")).toBeInTheDocument();
    });
  });

  it("submits credentials successfully", async () => {
    vi.mocked(client.POST).mockResolvedValue({
      data: { data: { id: 1, name: "Admin", email: "a@b.c", role: "admin", officer_house_id: null } },
      error: undefined,
      response: new Response(null, { status: 200 }),
    } as never);

    renderWithProviders(<LoginPage />);
    await userEvent.type(screen.getByLabelText(/email/i), "admin@test.com");
    await userEvent.type(screen.getByLabelText(/password/i), "password");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(client.POST).toHaveBeenCalledWith("/v1/auth/login", {
        body: { email: "admin@test.com", password: "password" },
      });
    });
  });
});
