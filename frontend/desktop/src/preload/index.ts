import { contextBridge, ipcRenderer } from "electron";
import type { ApiConnectionStatus } from "../shared/api";

contextBridge.exposeInMainWorld(
  "desktop",
  Object.freeze({
    getVersion: () => ipcRenderer.invoke("app:get-version") as Promise<string>,
    checkApiHealth: () =>
      ipcRenderer.invoke("api:health-check") as Promise<ApiConnectionStatus>,
  }),
);
