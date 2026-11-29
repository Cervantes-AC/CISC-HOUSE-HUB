import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, externalizeDepsPlugin } from "electron-vite";

export default defineConfig({
  main: {
    // Setting DESKTOP_API_BASE_URL while building gives the installer a default server.
    define: {
      __BUILT_IN_API_BASE_URL__: JSON.stringify(process.env.DESKTOP_API_BASE_URL ?? ""),
    },
    plugins: [externalizeDepsPlugin()],
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        output: {
          format: "cjs",
          entryFileNames: "[name].cjs",
        },
      },
    },
  },
  renderer: {
    resolve: {
      alias: {
        "@": resolve("src/renderer/src"),
      },
    },
    plugins: [react()],
    server: {
      host: "localhost",
      port: 5173,
      strictPort: true,
    },
  },
});
