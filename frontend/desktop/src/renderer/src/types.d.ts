import type {
  ApiConnectionStatus,
  DesktopAuthStatus,
  DesktopLoginResult,
} from "../../shared/api";

declare global {
  interface Window {
    desktop: {
      getVersion: () => Promise<string>;
      checkApiHealth: () => Promise<ApiConnectionStatus>;
      login: (email: string, password: string) => Promise<DesktopLoginResult>;
      getAuthStatus: () => Promise<DesktopAuthStatus>;
      logout: () => Promise<DesktopAuthStatus>;
      onAuthExpired: (callback: () => void) => () => void;
    };
  }
}

export {};
