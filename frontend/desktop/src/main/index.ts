import { app, BrowserWindow, ipcMain } from "electron";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ApiClient,
  ApiHttpError,
  ApiNetworkError,
  ApiResponseError,
  ApiTimeoutError,
} from "./api/ApiClient";
import { ApiConfigurationError, resolveApiConfig } from "./api/apiConfig";
import type { ApiConnectionStatus } from "../shared/api";

const currentDirectory = dirname(fileURLToPath(import.meta.url));
let mainWindow: BrowserWindow | null = null;
let apiClient: ApiClient | undefined;

interface HealthResponse {
  data: {
    application: string;
    environment: string;
    php_version: string;
    database: "connected" | "disconnected";
    time: string;
    timezone: string;
  };
}

function assertTrustedSender(event: Electron.IpcMainInvokeEvent): void {
  if (
    event.sender !== mainWindow?.webContents ||
    event.senderFrame !== event.sender.mainFrame
  ) {
    throw new Error("Untrusted sender requested a desktop capability.");
  }
}

function getApiClient(): ApiClient {
  apiClient ??= new ApiClient(resolveApiConfig(app.isPackaged));
  return apiClient;
}

ipcMain.handle("app:get-version", (event, ...args: unknown[]) => {
  assertTrustedSender(event);
  if (args.length > 0) {
    throw new Error("The application-version request does not accept arguments.");
  }

  return app.getVersion();
});

ipcMain.handle(
  "api:health-check",
  async (event, ...args: unknown[]): Promise<ApiConnectionStatus> => {
    assertTrustedSender(event);
    if (args.length > 0) {
      throw new Error("The API health check does not accept arguments.");
    }

    const checkedAt = new Date().toISOString();
    try {
      const response = await getApiClient().get<HealthResponse>("/health");
      if (!isHealthResponse(response)) {
        throw new ApiResponseError(
          "The API returned an invalid health-check response.",
        );
      }

      return response.data.database === "connected"
        ? { status: "connected", checkedAt }
        : {
            status: "disconnected",
            checkedAt,
            message: "The API is reachable, but its database is disconnected.",
          };
    } catch (error) {
      return {
        status: "disconnected",
        checkedAt,
        message: getSafeHealthErrorMessage(error),
      };
    }
  },
);

function isHealthResponse(value: unknown): value is HealthResponse {
  if (typeof value !== "object" || value === null || !("data" in value)) {
    return false;
  }

  const data = value.data;
  return (
    typeof data === "object" &&
    data !== null &&
    "application" in data &&
    typeof data.application === "string" &&
    "environment" in data &&
    typeof data.environment === "string" &&
    "php_version" in data &&
    typeof data.php_version === "string" &&
    "database" in data &&
    (data.database === "connected" || data.database === "disconnected") &&
    "time" in data &&
    typeof data.time === "string" &&
    "timezone" in data &&
    typeof data.timezone === "string"
  );
}

function getSafeHealthErrorMessage(error: unknown): string {
  if (error instanceof ApiConfigurationError) {
    return error.message;
  }
  if (error instanceof ApiTimeoutError) {
    return `The API did not respond within ${error.timeoutMs} ms.`;
  }
  if (error instanceof ApiNetworkError) {
    return "Cannot reach the API. Check that the Laravel server is running and the API URL is correct.";
  }
  if (error instanceof ApiHttpError) {
    return `The API returned HTTP ${error.status}.`;
  }
  if (error instanceof ApiResponseError) {
    return "The API returned an invalid health-check response.";
  }

  console.error("Unexpected error while checking the API health.");
  return "The API connection could not be verified.";
}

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
