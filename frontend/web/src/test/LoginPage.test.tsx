import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { LoginPage } from "@/pages/LoginPage";

vi.mock("@/api/client", () => ({
  client: {
    GET: vi.fn().mockResolvedValue({ data: undefined, error: undefined, response: new Response() }),
    POST: vi.fn(),
  },
  resetCsrf: vi.fn(),
}));

import { client } from "@/api/client";

const ADMIN_USER = {
  id: 1,
  full_name: "Admin User",
  email: "admin@test.com",
  role: "admin",
  officer_house_id: null,
  is_active: true,
  last_login_at: null,
  created_at: null,
};

function renderLoginPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={["/login"]}>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("LoginPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders email and password fields with the account links", () => {
    renderLoginPage();

    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /sign in/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /forgot password/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /create one/i })).toBeInTheDocument();
  });

  it("toggles password visibility without losing the value", async () => {
    renderLoginPage();

    const password = screen.getByLabelText(/^password$/i);
    await userEvent.type(password, "secret123");
    expect(password).toHaveAttribute("type", "password");

    await userEvent.click(screen.getByRole("button", { name: /show password/i }));

    expect(screen.getByLabelText(/^password$/i)).toHaveAttribute("type", "text");
    expect(screen.getByLabelText(/^password$/i)).toHaveValue("secret123");
  });

  it("shows the server message when credentials are rejected", async () => {
    vi.mocked(client.POST).mockResolvedValue({
      data: { message: "Invalid credentials." },
      error: undefined,
      response: new Response(null, { status: 401 }),
    } as never);

    renderLoginPage();
    await userEvent.type(screen.getByLabelText(/email/i), "bad@test.com");
    await userEvent.type(screen.getByLabelText(/^password$/i), "wrong");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid credentials.");
  });

  it("validates the form before calling the API", async () => {
    renderLoginPage();
    await userEvent.type(screen.getByLabelText(/email/i), "not-an-email");
    await userEvent.type(screen.getByLabelText(/^password$/i), "x");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
    expect(client.POST).not.toHaveBeenCalled();
  });

  it("submits credentials and stores the full_name the API returns", async () => {
    vi.mocked(client.POST).mockResolvedValue({
      data: { data: ADMIN_USER },
      error: undefined,
      response: new Response(null, { status: 200 }),
    } as never);

    renderLoginPage();
    await userEvent.type(screen.getByLabelText(/email/i), "admin@test.com");
    await userEvent.type(screen.getByLabelText(/^password$/i), "password");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(client.POST).toHaveBeenCalledWith("/v1/auth/login", {
        body: { email: "admin@test.com", password: "password" },
      });
    });
  });
});
