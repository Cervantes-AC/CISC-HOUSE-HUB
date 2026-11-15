import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld(
  "desktop",
  Object.freeze({
    getVersion: () => ipcRenderer.invoke("app:get-version") as Promise<string>,
  }),
);
