import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

/**
 * UsersPage unit tests (Phase 8). The openapi-fetch client is mocked so the
 * page exercises the same hooks the app uses; the assertions pin the contract
 * the Laravel endpoints expose (paths, path params, and the message shown when
 * the server refuses an action).
 */
vi.mock("@/api/client", () => ({
  client: {
    GET: vi.fn(),
    POST: vi.fn(),
    PATCH: vi.fn(),
    DELETE: vi.fn(),
  },
  resetCsrf: vi.fn(),
}));

vi.mock("@/features/auth/AuthContext", () => ({
  useAuth: () => ({
    user: {
      id: 1,
      full_name: "Admin User",
      email: "admin@test.com",
      role: "admin",
      officer_house_id: null,
      is_active: true,
      account_status: "active",
      last_login_at: null,
    },
  }),
}));

import { client } from "@/api/client";
import { UsersPage } from "@/pages/UsersPage";

const PENDING_USER = {
  id: 10,
  full_name: "Pending User",
  email: "pending@test.com",
  role: "student",
  officer_house_id: null,
  is_active: false,
  account_status: "pending",
  status_reason: null,
  last_login_at: null,
  created_at: null,
};

const ACTIVE_USER = {
  id: 11,
  full_name: "Active Officer",
  email: "officer@test.com",
  role: "house_officer",
  officer_house_id: 2,
  is_active: true,
  account_status: "active",
  status_reason: null,
  last_login_at: null,
  created_at: null,
};

const SUSPENDED_USER = {
  id: 12,
  full_name: "Suspended Member",
  email: "suspended@test.com",
  role: "faculty",
  officer_house_id: null,
  is_active: false,
  account_status: "suspended",
  status_reason: "Temporary hold pending review",
  last_login_at: null,
  created_at: null,
};

function listBody() {
  return {
    data: [PENDING_USER, ACTIVE_USER, SUSPENDED_USER],
    meta: { current_page: 1, last_page: 1, per_page: 25, total: 3 },
  };
}

function ok<T>(data: T) {
  return { data, error: undefined, response: new Response(null, { status: 200 }) } as never;
}

function renderUsersPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <UsersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("UsersPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(client.GET).mockResolvedValue(ok(listBody()));
  });

  it("lists accounts and only offers approval on pending rows", async () => {
    renderUsersPage();

    expect(await screen.findByText("Pending User")).toBeInTheDocument();
    expect(screen.getByText("Active Officer")).toBeInTheDocument();
    expect(screen.getByText("3 accounts")).toBeInTheDocument();

    // Status badges live inside their row (the filter also offers the labels).
    expect(
      within(screen.getByRole("row", { name: /pending user/i })).getByText("Pending"),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("row", { name: /active officer/i })).getByText("Active"),
    ).toBeInTheDocument();

    // Approve appears only on the pending row; Suspend only on the active one;
    // Reactivate only on the suspended one. Manage is offered on every row.
    expect(screen.getAllByRole("button", { name: /approve/i })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /suspend/i })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /reactivate/i })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /manage/i })).toHaveLength(3);
  });

  it("sends the directory filters to the API", async () => {
    renderUsersPage();
    await screen.findByText("Pending User");

    await userEvent.selectOptions(screen.getByLabelText(/filter by account status/i), "pending");

    await waitFor(() => {
      const call = vi.mocked(client.GET).mock.calls.at(-1);
      expect(call?.[0]).toBe("/v1/users");
      const options = call?.[1] as unknown as { params: { query: Record<string, string> } };
      expect(options.params.query).toMatchObject({ page: "1", account_status: "pending" });
    });
  });

  it("activates a pending account and reports the API result", async () => {
    vi.mocked(client.POST).mockResolvedValue(
      ok({ data: { ...PENDING_USER, is_active: true, account_status: "active" } }),
    );

    renderUsersPage();
    await userEvent.click(await screen.findByRole("button", { name: /approve/i }));

    await waitFor(() => {
      expect(client.POST).toHaveBeenCalledWith("/v1/users/{user}/approve", {
        params: { path: { user: PENDING_USER.id } },
      });
    });

    expect(await screen.findByRole("status")).toHaveTextContent("Pending User has been activated.");
  });

  it("shows the server message when the action is refused", async () => {
    vi.mocked(client.POST).mockResolvedValue({
      data: undefined,
      error: { message: "At least one active administrator is required." },
      response: new Response(null, { status: 409 }),
    } as never);

    renderUsersPage();
    await userEvent.click(await screen.findByRole("button", { name: /approve/i }));

    // Failures are announced assertively (role="alert"), successes politely.
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "At least one active administrator is required.",
    );
  });

  it("requires a reason before suspending and calls the suspend endpoint", async () => {
    renderUsersPage();
    await userEvent.click(await screen.findByRole("button", { name: /suspend/i }));

    const dialog = (await screen.findByText(/^Suspend Active Officer$/)).closest("dialog");
    if (!dialog) throw new Error("The suspend dialog did not open.");
    await userEvent.click(within(dialog).getByRole("button", { name: /confirm suspend/i }));

    expect(await within(dialog).findByText(/reason is required/i)).toBeInTheDocument();
    expect(client.POST).not.toHaveBeenCalled();

    await userEvent.type(within(dialog).getByLabelText(/reason/i), "Temporary hold");
    vi.mocked(client.POST).mockResolvedValue(
      ok({ data: { ...ACTIVE_USER, is_active: false, account_status: "suspended" } }),
    );
    await userEvent.click(within(dialog).getByRole("button", { name: /confirm suspend/i }));

    await waitFor(() => {
      expect(client.POST).toHaveBeenCalledWith("/v1/users/{user}/suspend", {
        params: { path: { user: ACTIVE_USER.id } },
        body: { reason: "Temporary hold" },
      });
    });
    expect(await screen.findByRole("status")).toHaveTextContent(/suspended/i);
  });

  it("reactivates a suspended account through the dedicated endpoint", async () => {
    vi.mocked(client.POST).mockResolvedValue(
      ok({ data: { ...SUSPENDED_USER, is_active: true, account_status: "active" } }),
    );

    renderUsersPage();
    await userEvent.click(await screen.findByRole("button", { name: /reactivate/i }));

    await waitFor(() => {
      expect(client.POST).toHaveBeenCalledWith("/v1/users/{user}/reactivate", {
        params: { path: { user: SUSPENDED_USER.id } },
      });
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Suspended Member has been restored to active.",
    );
  });

  it("surfaces a failed directory read instead of an empty table", async () => {
    vi.mocked(client.GET).mockResolvedValue({
      data: undefined,
      error: { message: "This action is unauthorized." },
      response: new Response(null, { status: 403 }),
    } as never);

    renderUsersPage();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("This action is unauthorized.");
    expect(screen.queryByRole("button", { name: /manage/i })).not.toBeInTheDocument();
  });
});
