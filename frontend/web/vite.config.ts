import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "./src"),
    },
  },
  server: {
    // Bind all interfaces so both http://localhost:5173 and
    // http://127.0.0.1:5173 work on Windows (localhost may resolve to IPv6).
    host: true,
    port: 5173,
    strictPort: true,
    // Local dev: forward /api and /sanctum to the Laravel dev server so
    // cookie-based SPA auth (CSRF + session) works same-origin in the browser.
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
      "/sanctum": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
});
