import type { ApiConfig } from "./apiConfig";
import { ApiConfigurationError } from "./apiConfig";

export class ApiHttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly errors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiHttpError";
  }
}

export class ApiNetworkError extends Error {
  constructor() {
    super("Could not connect to the API.");
    this.name = "ApiNetworkError";
  }
}

export class ApiTimeoutError extends Error {
  constructor(public readonly timeoutMs: number) {
    super(`The API request timed out after ${timeoutMs} ms.`);
    this.name = "ApiTimeoutError";
  }
}

export class ApiResponseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiResponseError";
  }
}

export class ApiClient {
  private getAuthToken: (() => string | null) | undefined;
  private onUnauthorized: ((token: string) => Promise<void>) | undefined;

  constructor(private readonly config: ApiConfig) {}

  setAuthenticationHandlers(
    getAuthToken: () => string | null,
    onUnauthorized: (token: string) => Promise<void>,
  ): void {
    this.getAuthToken = getAuthToken;
    this.onUnauthorized = onUnauthorized;
  }

  get<T>(path: string): Promise<T> {
    return this.request<T>("GET", path);
  }

  getPublic<T>(path: string): Promise<T> {
    return this.request<T>("GET", path, undefined, undefined, false);
  }

  getAuthenticated<T>(path: string, token: string): Promise<T> {
    return this.request<T>("GET", path, undefined, token);
  }

  post<T>(path: string, data?: unknown): Promise<T> {
    return this.request<T>("POST", path, data);
  }

  /** For a request the server legitimately takes a long time to answer, such as an AI summary. */
  postSlow<T>(path: string, data: unknown, timeoutMs: number): Promise<T> {
    return this.request<T>("POST", path, data, undefined, true, timeoutMs);
  }

  postPublic<T>(path: string, data?: unknown): Promise<T> {
    return this.request<T>("POST", path, data, undefined, false);
  }

  postAuthenticated<T>(
    path: string,
    token: string,
    data?: unknown,
  ): Promise<T> {
    return this.request<T>("POST", path, data, token);
  }

  put<T>(path: string, data?: unknown): Promise<T> {
    return this.request<T>("PUT", path, data);
  }

  patch<T>(path: string, data?: unknown): Promise<T> {
    return this.request<T>("PATCH", path, data);
  }

  delete<T>(path: string, data?: unknown): Promise<T> {
    return this.request<T>("DELETE", path, data);
  }

  private async request<T>(
    method: string,
    path: string,
    data?: unknown,
    token?: string,
    useCurrentAuth = true,
    timeoutMs = this.config.timeoutMs,
  ): Promise<T> {
    const url = this.resolvePath(path);
    let body: string | undefined;

    if (data !== undefined) {
      try {
        body = JSON.stringify(data);
      } catch {
        throw new ApiResponseError("The request body could not be serialized.");
      }
    }

    const requestToken =
      token ?? (useCurrentAuth ? this.getAuthToken?.() : null) ?? undefined;
    const headers = new Headers({ Accept: "application/json" });
    if (requestToken) {
      headers.set("Authorization", `Bearer ${requestToken}`);
    }
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    let response: Response;
    let responseText: string;
    try {
      response = await fetch(url, {
        method,
        headers,
        body,
        signal: controller.signal,
      });
      responseText = response.status === 204 ? "" : await response.text();
    } catch (error) {
      if (controller.signal.aborted) {
        throw new ApiTimeoutError(timeoutMs);
      }

      throw new ApiNetworkError();
    } finally {
      clearTimeout(timeout);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    let responseBody: unknown;
    if (responseText) {
      try {
        responseBody = JSON.parse(responseText);
      } catch {
        if (response.ok) {
          throw new ApiResponseError("The API returned invalid JSON.");
        }
      }
    }

    if (!response.ok) {
      const message =
        typeof responseBody === "object" &&
        responseBody !== null &&
        "message" in responseBody &&
        typeof responseBody.message === "string"
          ? responseBody.message
          : `The API request failed with HTTP ${response.status}.`;

      let errors: Record<string, string[]> | undefined;
      if (
        typeof responseBody === "object" &&
        responseBody !== null &&
        "errors" in responseBody &&
        typeof responseBody.errors === "object" &&
        responseBody.errors !== null
      ) {
        const validationErrors: Record<string, string[]> = {};
        for (const [field, messages] of Object.entries(responseBody.errors)) {
          if (
            Array.isArray(messages) &&
            messages.every((item): item is string => typeof item === "string")
          ) {
            validationErrors[field] = messages;
          }
        }
        errors = validationErrors;
      }

      if (response.status === 401 && requestToken && this.onUnauthorized) {
        await this.onUnauthorized(requestToken);
      }

      throw new ApiHttpError(
        response.status,
        message,
        errors,
      );
    }

    if (responseBody === undefined) {
      throw new ApiResponseError("The API returned an empty response.");
    }

    return responseBody as T;
  }

  private resolvePath(path: string): URL {
    if (
      !path.trim() ||
      path.startsWith("//") ||
      path.includes("\\") ||
      /^[a-z][a-z\d+.-]*:/i.test(path)
    ) {
      throw new ApiConfigurationError(
        "API paths must be relative to the configured API base URL.",
      );
    }

    const base = new URL(this.config.baseUrl);
    const apiRoot = `${base.pathname.replace(/\/+$/, "")}/`;
    const url = new URL(path.replace(/^\/+/, ""), `${base.origin}${apiRoot}`);

    if (
      url.origin !== base.origin ||
      !url.pathname.startsWith(apiRoot)
    ) {
      throw new ApiConfigurationError(
        "The API path cannot leave the configured API base URL.",
      );
    }

    return url;
  }
}
