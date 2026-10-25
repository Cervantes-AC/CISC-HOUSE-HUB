import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { RegisterPage } from "@/pages/RegisterPage";

vi.mock("@/api/client", () => ({
  client: {
    GET: vi.fn().mockResolvedValue({ data: undefined, error: undefined, response: new Response() }),
    POST: vi.fn(),
  },
  resetCsrf: vi.fn(),
}));

import { client } from "@/api/client";

function renderRegisterPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={["/register"]}>
        <AuthProvider>
          <RegisterPage />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("RegisterPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the registration fields and the pending-activation note", () => {
    renderRegisterPage();

    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/confirm password/i)).toBeInTheDocument();
    expect(screen.getByRole("checkbox")).toBeInTheDocument();
    expect(screen.getByText(/an administrator activates new accounts/i)).toBeInTheDocument();
  });

  it("requires the privacy notice to be accepted", async () => {
    renderRegisterPage();

    await userEvent.type(screen.getByLabelText(/full name/i), "Juan Dela Cruz");
    await userEvent.type(screen.getByLabelText(/email/i), "juan@example.com");
    await userEvent.type(screen.getByLabelText(/^password$/i), "password1");
    await userEvent.type(screen.getByLabelText(/confirm password/i), "password1");
    await userEvent.click(screen.getByRole("button", { name: /create account/i }));

    expect(
      await screen.findByText(/accept the privacy notice and terms/i),
    ).toBeInTheDocument();
    expect(client.POST).not.toHaveBeenCalled();
  });

  it("posts the registration and reports the pending-activation message", async () => {
    vi.mocked(client.POST).mockResolvedValue({
      data: {
        message:
          "Registration received. An administrator must activate your account before you can sign in.",
      },
      error: undefined,
      response: new Response(null, { status: 201 }),
    } as never);

    renderRegisterPage();

    await userEvent.type(screen.getByLabelText(/full name/i), "Juan Dela Cruz");
    await userEvent.type(screen.getByLabelText(/email/i), "juan@example.com");
    await userEvent.type(screen.getByLabelText(/^password$/i), "password1");
    await userEvent.type(screen.getByLabelText(/confirm password/i), "password1");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: /create account/i }));

    expect(
      await screen.findByRole("heading", { name: /registration received/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/administrator must activate your account/i),
    ).toBeInTheDocument();
    expect(client.POST).toHaveBeenCalledWith("/v1/auth/register", {
      body: {
        full_name: "Juan Dela Cruz",
        email: "juan@example.com",
        password: "password1",
        password_confirmation: "password1",
      },
    });
  });
});
