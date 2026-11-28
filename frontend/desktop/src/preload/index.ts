import { contextBridge, ipcRenderer } from "electron";
import type {
  ApiConnectionStatus,
  DesktopAuthStatus,
  DesktopLoginResult,
} from "../shared/api";

contextBridge.exposeInMainWorld(
  "desktop",
  Object.freeze({
    getVersion: () => ipcRenderer.invoke("app:get-version") as Promise<string>,
    checkApiHealth: () =>
      ipcRenderer.invoke("api:health-check") as Promise<ApiConnectionStatus>,
    login: (email: string, password: string) =>
      ipcRenderer.invoke("auth:login", { email, password }) as Promise<DesktopLoginResult>,
    getAuthStatus: () =>
      ipcRenderer.invoke("auth:status") as Promise<DesktopAuthStatus>,
    logout: () =>
      ipcRenderer.invoke("auth:logout") as Promise<DesktopAuthStatus>,
    onAuthExpired: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on("auth:expired", handler);
      return () => ipcRenderer.removeListener("auth:expired", handler);
    },
  }),
);
