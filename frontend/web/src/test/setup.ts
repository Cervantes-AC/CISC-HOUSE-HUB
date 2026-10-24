import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Unmount between tests so each test starts from a clean DOM.
afterEach(() => {
  cleanup();
});
