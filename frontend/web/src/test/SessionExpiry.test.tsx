import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { LoginPage } from "@/pages/LoginPage";
import { SESSION_EXPIRED_EVENT, consumeSessionExpiredNotice } from "@/lib/session";

vi.mock("@/api/client", () => ({
  client: {
    GET: vi.fn().mockResolvedValue({ data: undefined, error: undefined, response: new Response() }),
    POST: vi.fn(),
  },
  resetCsrf: vi.fn(),
}));

function renderLogin() {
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

describe("session expiry notice", () => {
  beforeEach(() => sessionStorage.clear());

  it("is recorded when the API reports an expired session, and read exactly once", () => {
    const view = renderLogin();
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    view.unmount();

    expect(consumeSessionExpiredNotice()).toBe(true);
    expect(consumeSessionExpiredNotice()).toBe(false);
  });

  it("explains the redirect on the sign-in screen", async () => {
    sessionStorage.setItem("cisc:session-expired-notice", "1");
    renderLogin();

    expect(await screen.findByText(/your session expired/i)).toBeInTheDocument();
  });

  it("stays quiet on an ordinary visit", async () => {
    renderLogin();

    await screen.findByRole("heading", { name: /sign in/i });
    expect(screen.queryByText(/your session expired/i)).not.toBeInTheDocument();
  });
});
