import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config";

// Vitest reuses the Vite config (react plugin + @ alias) and adds the
// jsdom environment and the Testing Library setup file.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: "./src/test/setup.ts",
      // Exclude Playwright E2E specs (run separately via `npm run test:e2e`).
      exclude: ["e2e/**", "node_modules/**"],
    },
  }),
);
