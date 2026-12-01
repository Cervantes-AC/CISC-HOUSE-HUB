import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { ProfilePage } from "@/pages/ProfilePage";

vi.mock("@/api/client", () => ({
  client: { GET: vi.fn(), POST: vi.fn(), PATCH: vi.fn() },
  resetCsrf: vi.fn(),
}));

import { client } from "@/api/client";

const ME = {
  id: 7,
  full_name: "Sam Student",
  email: "sam@example.com",
  role: "student",
  officer_house_id: null,
  is_active: true,
  last_login_at: "2026-12-01T01:00:00+00:00",
  created_at: null,
};

const reply = (data: unknown, status = 200) =>
  ({ data, error: status >= 400 ? data : undefined, response: new Response(null, { status }) }) as never;

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <AuthProvider>
          <ProfilePage />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("ProfilePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(client.GET).mockResolvedValue(reply({ data: ME }));
  });

  it("shows the account and keeps the email read-only", async () => {
    renderPage();

    expect(await screen.findByDisplayValue("Sam Student")).toBeInTheDocument();
    expect(screen.getByText("sam@example.com")).toBeInTheDocument();
    expect(screen.getByText(/student/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^email/i)).not.toBeInTheDocument();
  });

  it("saves a new name and shows the saved name", async () => {
    vi.mocked(client.PATCH).mockResolvedValue(reply({ data: { ...ME, full_name: "Samuel Student" } }));
    renderPage();

    const name = await screen.findByLabelText(/full name/i);
    await userEvent.clear(name);
    await userEvent.type(name, "Samuel Student");
    await userEvent.click(screen.getByRole("button", { name: /save name/i }));

    await waitFor(() =>
      expect(client.PATCH).toHaveBeenCalledWith("/v1/auth/profile", { body: { full_name: "Samuel Student" } }),
    );
    expect(await screen.findByText(/name saved/i)).toBeInTheDocument();
  });

  it("refuses a name that is too short without calling the server", async () => {
    renderPage();

    const name = await screen.findByLabelText(/full name/i);
    await userEvent.clear(name);
    await userEvent.type(name, "S");
    await userEvent.click(screen.getByRole("button", { name: /save name/i }));

    expect(await screen.findByText(/enter your full name/i)).toBeInTheDocument();
    expect(client.PATCH).not.toHaveBeenCalled();
  });

  async function fillPasswords(current: string, next: string, confirm: string) {
    await userEvent.type(await screen.findByLabelText(/current password/i), current);
    await userEvent.type(screen.getByLabelText(/^new password/i), next);
    await userEvent.type(screen.getByLabelText(/confirm new password/i), confirm);
    await userEvent.click(screen.getByRole("button", { name: /change password/i }));
  }

  it("changes the password and clears the fields", async () => {
    vi.mocked(client.POST).mockResolvedValue(reply({ message: "Your password has been changed. Other devices were signed out." }));
    renderPage();

    await fillPasswords("old-password1", "Brand-new-1", "Brand-new-1");

    await waitFor(() =>
      expect(client.POST).toHaveBeenCalledWith("/v1/auth/change-password", {
        body: { current_password: "old-password1", password: "Brand-new-1", password_confirmation: "Brand-new-1" },
      }),
    );
    expect(await screen.findByText(/password has been changed/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/current password/i)).toHaveValue("");
  });

  it("does not send mismatched or unchanged passwords", async () => {
    renderPage();

    await fillPasswords("old-password1", "Brand-new-1", "Different-1");
    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
    expect(client.POST).not.toHaveBeenCalled();
  });

  it("shows the server's reason when the current password is wrong", async () => {
    vi.mocked(client.POST).mockResolvedValue(
      reply({ message: "The given data was invalid.", errors: { current_password: ["The current password is incorrect."] } }, 422),
    );
    renderPage();

    await fillPasswords("wrong-password1", "Brand-new-1", "Brand-new-1");

    expect(await screen.findByText(/current password is incorrect/i)).toBeInTheDocument();
  });
});
