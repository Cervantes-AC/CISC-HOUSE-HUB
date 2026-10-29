import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { DataState } from "@/components/ui/DataState";

describe("DataState", () => {
  it("shows loading spinner when pending", () => {
    render(
      <DataState
        query={{ isPending: true, isError: false, data: undefined, error: null }}
        render={() => <p>content</p>}
      />,
    );
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  it("shows error message on failure", () => {
    render(
      <DataState
        query={{
          isPending: false,
          isError: true,
          data: undefined,
          error: new Error("Network error"),
        }}
        render={() => <p>content</p>}
      />,
    );
    expect(screen.getByText("Network error")).toBeInTheDocument();
  });

  it("shows empty state when empty predicate returns true", () => {
    render(
      <DataState
        query={{ isPending: false, isError: false, data: [], error: null }}
        render={(d) => <p>count: {d.length}</p>}
        empty={(d) => d.length === 0}
      />,
    );
    expect(screen.getByText(/no records found/i)).toBeInTheDocument();
  });

  it("renders content on success", () => {
    render(
      <DataState
        query={{ isPending: false, isError: false, data: [1, 2], error: null }}
        render={(d) => <p>count: {d.length}</p>}
        empty={(d) => d.length === 0}
      />,
    );
    expect(screen.getByText("count: 2")).toBeInTheDocument();
  });
});
