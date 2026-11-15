import { app, BrowserWindow, ipcMain } from "electron";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const currentDirectory = dirname(fileURLToPath(import.meta.url));
let mainWindow: BrowserWindow | null = null;

ipcMain.handle("app:get-version", (event) => {
  if (event.sender !== mainWindow?.webContents) {
    throw new Error("Untrusted sender requested the application version.");
  }

  return app.getVersion();
});

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 720,
    minHeight: 540,
    show: true,
    backgroundColor: "#f4f6fa",
    title: "CISC House Hub — Admin Desktop Application",
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(currentDirectory, "../preload/index.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.on(
    "did-fail-load",
    (_event, errorCode, errorDescription, validatedURL) => {
      console.error(
        `Renderer failed to load (${errorCode}): ${errorDescription} [${validatedURL}]`,
      );
    },
  );
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));

  const rendererUrl = process.env.ELECTRON_RENDERER_URL;
  const loadPage = rendererUrl
    ? mainWindow.loadURL(rendererUrl)
    : mainWindow.loadFile(join(currentDirectory, "../renderer/index.html"));

  void loadPage.catch((error: unknown) => {
    console.error("Could not load the desktop renderer:", error);
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  app.setAppUserModelId("edu.cisc.househub.admin");
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
