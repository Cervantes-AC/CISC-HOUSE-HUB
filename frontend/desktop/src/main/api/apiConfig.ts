export interface ApiConfig {
  baseUrl: string;
  timeoutMs: number;
}

export class ApiConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiConfigurationError";
  }
}

const DEVELOPMENT_API_URL = "http://127.0.0.1:8000";
const DEFAULT_TIMEOUT_MS = 10_000;
const MAX_TIMEOUT_MS = 120_000;

export function resolveApiConfig(
  isPackaged: boolean,
  environment: NodeJS.ProcessEnv = process.env,
  builtInUrl = "",
): ApiConfig {
  const configuredUrl =
    environment.DESKTOP_API_BASE_URL?.trim() || (isPackaged ? builtInUrl.trim() : "");
  const baseUrl = normalizeApiBaseUrl(
    configuredUrl || (isPackaged ? "" : DEVELOPMENT_API_URL),
  );
  if (isPackaged && !isEncryptedOrLocal(new URL(baseUrl))) {
    throw new ApiConfigurationError(
      "DESKTOP_API_BASE_URL must use https unless the API runs on this computer.",
    );
  }
  const timeoutMs = parseTimeout(environment.DESKTOP_API_TIMEOUT_MS);

  return { baseUrl, timeoutMs };
}

/** Administrator credentials and tokens must not cross a network unencrypted. */
function isEncryptedOrLocal(url: URL): boolean {
  return url.protocol === "https:" || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

function normalizeApiBaseUrl(value: string): string {
  if (!value) {
    throw new ApiConfigurationError(
      "DESKTOP_API_BASE_URL must be set for the packaged application.",
    );
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ApiConfigurationError(
      "DESKTOP_API_BASE_URL must be a valid absolute HTTP or HTTPS URL.",
    );
  }

  if (
    !["http:", "https:"].includes(url.protocol) ||
    !url.hostname ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new ApiConfigurationError(
      "DESKTOP_API_BASE_URL must be an HTTP or HTTPS URL without credentials, query, or fragment.",
    );
  }

  const path = url.pathname.replace(/\/+$/, "");
  url.pathname = path.endsWith("/api/v1") ? path : `${path}/api/v1`;
  url.search = "";
  url.hash = "";

  return url.toString().replace(/\/+$/, "");
}

function parseTimeout(value: string | undefined): number {
  if (value === undefined || value.trim() === "") {
    return DEFAULT_TIMEOUT_MS;
  }

  const timeoutMs = Number(value);
  if (
    !Number.isSafeInteger(timeoutMs) ||
    timeoutMs < 1 ||
    timeoutMs > MAX_TIMEOUT_MS
  ) {
    throw new ApiConfigurationError(
      `DESKTOP_API_TIMEOUT_MS must be a whole number between 1 and ${MAX_TIMEOUT_MS}.`,
    );
  }

  return timeoutMs;
}
