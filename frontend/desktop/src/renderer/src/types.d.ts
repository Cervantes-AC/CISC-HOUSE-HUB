import type { ApiConnectionStatus } from "../../shared/api";

declare global {
  interface Window {
    desktop: {
      getVersion: () => Promise<string>;
      checkApiHealth: () => Promise<ApiConnectionStatus>;
    };
  }
}

export {};
