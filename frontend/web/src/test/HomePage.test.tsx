import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { HomePage } from "../pages/HomePage";

/**
 * HomePage reads backend health via TanStack Query. The unit test supplies a
 * query client with retries off; the health request is expected to fail in
 * jsdom, which exercises the error state while the static, brand-critical
 * house content still renders.
 */
function renderHomePage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("HomePage", () => {
  it("renders the three official houses", () => {
    renderHomePage();

    expect(screen.getByText("Java House")).toBeInTheDocument();
    expect(screen.getByText("Python House")).toBeInTheDocument();
    expect(screen.getByText("Perl House")).toBeInTheDocument();
  });
});
