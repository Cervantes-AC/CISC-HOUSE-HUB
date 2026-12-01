import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

/**
 * Check-in flow tests (AC-4). The openapi-fetch client is mocked, so the page
 * runs against the real hooks and we pin the contract the Laravel verify
 * endpoint exposes: the POST body shape and how each rejection maps to copy.
 */
vi.mock("@/api/client", () => ({
  client: { GET: vi.fn(), POST: vi.fn() },
  resetCsrf: vi.fn(),
}));

vi.mock("@/features/auth/AuthContext", () => ({
  useAuth: () => ({
    user: {
      id: 5,
      full_name: "Student One",
      email: "student@test.com",
      role: "student",
      officer_house_id: null,
      is_active: true,
      last_login_at: null,
    },
  }),
}));

import { client } from "@/api/client";
import { describeCheckInError } from "@/features/attendance/api";
import { CheckInPage } from "@/pages/CheckInPage";

const OPEN_EVENT = {
  id: 42,
  title: "House Relay",
  status: "ongoing",
  venue_name: "Gym",
  starts_at: new Date(Date.now() - 3_600_000).toISOString(),
  checkin_opens_at: new Date(Date.now() - 1_800_000).toISOString(),
  checkin_closes_at: new Date(Date.now() + 1_800_000).toISOString(),
};

function ok<T>(data: T) {
  return { data, error: undefined, response: new Response(null, { status: 200 }) } as never;
}

function fail(status: number, body: unknown) {
  return { data: undefined, error: body, response: new Response(null, { status }) } as never;
}

function renderCheckIn() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/check-in"]}>
        <CheckInPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("describeCheckInError", () => {
  it("maps each rejection reason to student-facing copy", () => {
    expect(describeCheckInError(409, { message: "Check-in rejected: duplicate" })).toMatch(
      /already checked in/i,
    );
    expect(describeCheckInError(422, { message: "Check-in rejected: expired_qr" })).toMatch(
      /rotated/i,
    );
    expect(describeCheckInError(422, { message: "Check-in rejected: outside_geofence" })).toMatch(
      /too far/i,
    );
    expect(describeCheckInError(429, {})).toMatch(/too many attempts/i);
  });

  it("surfaces the first validation message for a malformed request", () => {
    expect(
      describeCheckInError(422, {
        message: "The given data was invalid.",
        errors: { token: ["Code must be hex."] },
      }),
    ).toBe("Code must be hex.");
  });
});

describe("CheckInPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(client.GET).mockResolvedValue(ok({ data: [OPEN_EVENT] }));

    // jsdom has no geolocation; supply a fix so the check-in can proceed.
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (
          success: (pos: {
            coords: { latitude: number; longitude: number; accuracy: number };
          }) => void,
        ) => success({ coords: { latitude: 7.08, longitude: 125.6, accuracy: 12 } }),
      },
    });
  });

  it("lists only events open for check-in right now", async () => {
    renderCheckIn();

    expect(await screen.findByText("Event check-in")).toBeInTheDocument();
    expect(await screen.findByRole("option", { name: /house relay · gym/i })).toBeInTheDocument();
  });

  it("posts a scanned token and the captured location to the verify endpoint", async () => {
    vi.mocked(client.POST).mockResolvedValue(
      ok({ data: { id: 1, event_id: 42, method: "qr_geofence" } }),
    );

    renderCheckIn();
    await userEvent.selectOptions(await screen.findByLabelText(/event/i), String(OPEN_EVENT.id));
    await userEvent.type(screen.getByLabelText(/check-in code/i), "abcd1234ef567890");
    await userEvent.click(screen.getByRole("button", { name: /share my location/i }));
    await userEvent.click(screen.getByRole("button", { name: /^check in$/i }));

    await waitFor(() => {
      expect(client.POST).toHaveBeenCalledWith(
        "/v1/attendance/verify",
        expect.objectContaining({
          body: expect.objectContaining({
            event_id: 42,
            token: "abcd1234ef567890",
            latitude: 7.08,
            longitude: 125.6,
            gps_accuracy: 12,
          }),
        }),
      );
    });

    expect(await screen.findByRole("status")).toHaveTextContent(/you're checked in/i);
  });

  it("explains a duplicate check-in and clears the stale code", async () => {
    vi.mocked(client.POST).mockResolvedValue(
      fail(409, { message: "Check-in rejected: duplicate" }),
    );

    renderCheckIn();
    await userEvent.selectOptions(await screen.findByLabelText(/event/i), String(OPEN_EVENT.id));
    await userEvent.type(screen.getByLabelText(/check-in code/i), "abcd1234ef567890");
    await userEvent.click(screen.getByRole("button", { name: /share my location/i }));
    await userEvent.click(screen.getByRole("button", { name: /^check in$/i }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/already checked in/i);
    expect(screen.getByLabelText(/check-in code/i)).toHaveValue("");
  });

  it("accepts the six-digit code shown on a house officer's phone or the desktop app", async () => {
    vi.mocked(client.POST).mockResolvedValue(
      ok({ data: { id: 1, event_id: 42, method: "qr_geofence" } }),
    );

    renderCheckIn();
    await userEvent.selectOptions(await screen.findByLabelText(/event/i), String(OPEN_EVENT.id));
    await userEvent.type(screen.getByLabelText(/check-in code/i), "483920");
    await userEvent.click(screen.getByRole("button", { name: /share my location/i }));
    await userEvent.click(screen.getByRole("button", { name: /^check in$/i }));

    await waitFor(() => {
      expect(client.POST).toHaveBeenCalledWith(
        "/v1/attendance/verify",
        expect.objectContaining({ body: expect.objectContaining({ token: "483920" }) }),
      );
    });
  });

  it("pastes the code from a venue link even when the server name looks like a code", async () => {
    const user = userEvent.setup();
    renderCheckIn();
    await screen.findByLabelText(/check-in code/i);
    await navigator.clipboard.writeText(
      "https://desktop-deadbeef01.example.ts.net/check-in?event=42&token=abcd1234ef567890",
    );
    await user.click(screen.getByRole("button", { name: /paste code/i }));

    await waitFor(() =>
      expect(screen.getByLabelText(/check-in code/i)).toHaveValue("abcd1234ef567890"),
    );
  });

  it("does not list an event before it starts when it has no explicit check-in window", async () => {
    const later = {
      ...OPEN_EVENT,
      id: 43,
      title: "Tomorrow Rally",
      status: "scheduled",
      starts_at: new Date(Date.now() + 86_400_000).toISOString(),
      ends_at: new Date(Date.now() + 90_000_000).toISOString(),
      checkin_opens_at: null,
      checkin_closes_at: null,
    };
    vi.mocked(client.GET).mockResolvedValue(ok({ data: [OPEN_EVENT, later] }));

    renderCheckIn();

    expect(await screen.findByRole("option", { name: /house relay/i })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /tomorrow rally/i })).not.toBeInTheDocument();
  });
});
