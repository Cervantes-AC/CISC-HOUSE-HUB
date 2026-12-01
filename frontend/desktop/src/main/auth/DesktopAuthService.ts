import {
  ApiHttpError,
  ApiNetworkError,
  ApiTimeoutError,
} from "../api/ApiClient";
import type { ApiClient } from "../api/ApiClient";
import type {
  DesktopAuthStatus,
  DesktopLoginResult,
  DesktopPermission,
  DesktopUser,
} from "../../shared/api";
import type { EncryptedTokenStore } from "./EncryptedTokenStore";

interface LoginResponse {
  token: string;
  user: DesktopUser;
  permissions: DesktopPermission[];
}

interface CurrentUserResponse {
  data: DesktopUser & { permissions: DesktopPermission[] };
}

const DESKTOP_PERMISSIONS: readonly DesktopPermission[] = [
  "students.view",
  "students.create",
  "students.update",
  "students.delete",
  "houses.view",
  "houses.create",
  "houses.update",
  "houses.delete",
  "assignments.view",
  "assignments.create",
  "users.view",
  "users.manage",
  "events.view",
  "events.manage",
  "attendance.view",
  "attendance.manage",
  "points.view",
  "points.manage",
  "reports.view",
  "announcements.view",
  "announcements.manage",
  "audit_logs.view",
];

export class DesktopAuthService {
  private token: string | null = null;

  constructor(
    private readonly api: ApiClient,
    private readonly tokenStore: EncryptedTokenStore,
    private readonly onSessionExpired: () => void = () => {},
  ) {
    this.api.setAuthenticationHandlers(
      () => this.token,
      (token) => this.handleUnauthorized(token),
    );
  }

  async login(email: string, password: string): Promise<DesktopLoginResult> {
    try {
      const response = await this.api.postPublic<unknown>(
        "/desktop/auth/login",
        { email, password },
      );
      const loginResponse = parseLoginResponse(response);
      if (!loginResponse) {
        const token = readResponseToken(response);
        if (token) {
          await this.revokeToken(token);
        }
        return {
          status: "error",
          message: "The authentication service returned an invalid response.",
        };
      }

      const token = loginResponse.token;
      let persistence: "secure" | "memory-only";
      let message: string | undefined;
      try {
        if (await this.tokenStore.isEncryptionAvailable()) {
          await this.tokenStore.save(token);
          persistence = "secure";
        } else {
          await this.tokenStore.clear();
          persistence = "memory-only";
          message =
            "Secure storage is unavailable. You will need to sign in again after closing the application.";
        }
      } catch {
        await this.revokeToken(token);
        return {
          status: "error",
          message: "The secure sign-in could not be saved on this device.",
        };
      }

      this.token = token;
      return {
        status: "authenticated",
        user: loginResponse.user,
        permissions: loginResponse.permissions,
        persistence,
        ...(message ? { message } : {}),
      };
    } catch (error) {
      return mapLoginError(error);
    }
  }

  async getCurrentUser(): Promise<DesktopAuthStatus> {
    let token: string | null;
    try {
      token = this.token ?? (await this.tokenStore.load());
    } catch {
      this.token = null;
      return {
        status: "unavailable",
        message: "The saved administrator session could not be read securely.",
      };
    }

    if (!token) {
      const encryptionAvailable =
        await this.tokenStore.isEncryptionAvailable();
      return {
        status: "unauthenticated",
        ...(!encryptionAvailable
          ? {
              message:
                "Secure storage is unavailable. Sign-in will last only until the application closes.",
            }
          : {}),
      };
    }

    try {
      const response = await this.api.getAuthenticated<CurrentUserResponse>(
        "/desktop/auth/me",
        token,
      );
      const user = parseCurrentUser(response);
      const permissions = parsePermissions(response);
      if (!user || !permissions) {
        return {
          status: "unavailable",
          message: "The authentication service returned an invalid response.",
        };
      }

      const encryptionAvailable =
        await this.tokenStore.isEncryptionAvailable();
      this.token = token;
      return {
        status: "authenticated",
        user,
        permissions,
        persistence: encryptionAvailable ? "secure" : "memory-only",
        ...(!encryptionAvailable
          ? {
              message:
                "Secure storage is unavailable. This session will not be restored after closing the application.",
            }
          : {}),
      };
    } catch (error) {
      if (error instanceof ApiHttpError && [401, 403].includes(error.status)) {
        if (error.status === 403) {
          await this.revokeToken(token);
        }
        try {
          await this.clearLocalToken();
        } catch {
          return {
            status: "unavailable",
            message:
              "Your session is no longer authorized, but its saved data could not be removed.",
          };
        }
        return {
          status: "unauthenticated",
          message: "Your administrator session has expired. Please sign in again.",
        };
      }

      return {
        status: "unavailable",
        message: mapConnectionError(error),
      };
    }
  }

  async logout(): Promise<{ status: "unauthenticated"; message?: string }> {
    let token = this.token;
    let tokenReadFailed = false;
    if (!token) {
      try {
        token = await this.tokenStore.load();
        if (!token && !(await this.tokenStore.isEncryptionAvailable())) {
          tokenReadFailed = true;
        }
      } catch {
        tokenReadFailed = true;
      }
    }

    let serverRevoked = true;

    if (token) {
      try {
        await this.api.postAuthenticated<void>(
          "/desktop/auth/logout",
          token,
        );
      } catch {
        serverRevoked = false;
      }
    }

    this.token = null;
    try {
      await this.tokenStore.clear();
    } catch {
      return {
        status: "unauthenticated",
        message:
          "You are signed out in this window, but secure session data could not be removed from this device.",
      };
    }

    return {
      status: "unauthenticated",
      ...(!serverRevoked || tokenReadFailed
        ? {
            message:
              "Signed out on this device, but the server could not confirm token revocation. Connect to the API and sign in again.",
          }
        : {}),
    };
  }

  private async clearLocalToken(): Promise<void> {
    this.token = null;
    await this.tokenStore.clear();
  }

  private async handleUnauthorized(token: string): Promise<void> {
    if (this.token !== token) {
      return;
    }

    this.token = null;
    try {
      await this.tokenStore.clear();
    } catch {
      throw new Error(
        "The API session expired, but secure session data could not be removed.",
      );
    }

    this.onSessionExpired();
  }

  private async revokeToken(token: string): Promise<void> {
    try {
      await this.api.postAuthenticated<void>(
        "/desktop/auth/logout",
        token,
      );
    } catch {
      // The token is never retained or surfaced when secure persistence fails.
    }
  }
}

function mapLoginError(error: unknown): DesktopLoginResult {
  if (error instanceof ApiHttpError) {
    if (error.status === 401) {
      return { status: "error", message: "Email or password is incorrect." };
    }
    if (error.status === 403) {
      return {
        status: "error",
        message: "This account does not have administrator access.",
      };
    }
    if (error.status === 422) {
      return {
        status: "error",
        message: "Check the email and password fields.",
        errors: pickFieldErrors(error.errors),
      };
    }
    if (error.status === 429) {
      return {
        status: "error",
        message: "Too many sign-in attempts. Wait a minute and try again.",
      };
    }

    return {
      status: "error",
      message:
        error.status >= 500
          ? "The authentication service is temporarily unavailable."
          : "Sign-in could not be completed.",
    };
  }

  return { status: "error", message: mapConnectionError(error) };
}

function mapConnectionError(error: unknown): string {
  if (error instanceof ApiTimeoutError) {
    return "The API request timed out. Check your connection and try again.";
  }
  if (error instanceof ApiNetworkError) {
    return "Cannot reach the API. Check your connection and try again.";
  }
  return "The API connection could not be verified. Try again later.";
}

function pickFieldErrors(
  errors: Record<string, string[]> | undefined,
): Partial<Record<"email" | "password", string>> | undefined {
  if (!errors) {
    return undefined;
  }

  const result: Partial<Record<"email" | "password", string>> = {};
  for (const field of ["email", "password"] as const) {
    const message = errors[field]?.[0];
    if (typeof message === "string") {
      result[field] = message.slice(0, 250);
    }
  }

  return Object.keys(result).length ? result : undefined;
}

function parseLoginResponse(
  value: unknown,
): LoginResponse | null {
  if (
    typeof value === "object" &&
    value !== null &&
    "data" in value &&
    typeof value.data === "object" &&
    value.data !== null &&
    "token" in value.data &&
    typeof value.data.token === "string" &&
    value.data.token.length > 0 &&
    value.data.token.length <= 512 &&
    !/[\r\n]/.test(value.data.token) &&
    "user" in value.data
  ) {
    const user = parseDesktopUser(value.data.user);
    const permissions = parsePermissions(value);
    if (user && permissions) {
      return { token: value.data.token, user, permissions };
    }
  }

  return null;
}

function parsePermissions(value: unknown): DesktopPermission[] | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("data" in value) ||
    typeof value.data !== "object" ||
    value.data === null ||
    !("permissions" in value.data)
  ) {
    return null;
  }

  return parsePermissionList(value.data.permissions);
}

function parsePermissionList(value: unknown): DesktopPermission[] | null {
  if (
    !Array.isArray(value) ||
    !value.every(
      (permission): permission is DesktopPermission =>
        typeof permission === "string" &&
        DESKTOP_PERMISSIONS.includes(permission as DesktopPermission),
    )
  ) {
    return null;
  }

  return [...new Set(value)];
}

function parseCurrentUser(
  value: unknown,
): DesktopUser | null {
  if (
    typeof value === "object" &&
    value !== null &&
    "data" in value
  ) {
    return parseDesktopUser(value.data);
  }

  return null;
}

function parseDesktopUser(value: unknown): DesktopUser | null {
  if (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "number" &&
    Number.isSafeInteger(value.id) &&
    value.id > 0 &&
    "full_name" in value &&
    typeof value.full_name === "string" &&
    "email" in value &&
    typeof value.email === "string" &&
    "role" in value &&
    value.role === "admin" &&
    "is_active" in value &&
    value.is_active === true
  ) {
    return {
      id: value.id,
      full_name: value.full_name,
      email: value.email,
      role: "admin",
      is_active: true,
    };
  }

  return null;
}

function readResponseToken(value: unknown): string | null {
  if (
    typeof value === "object" &&
    value !== null &&
    "data" in value &&
    typeof value.data === "object" &&
    value.data !== null &&
    "token" in value.data &&
    typeof value.data.token === "string" &&
    value.data.token.length > 0 &&
    value.data.token.length <= 512 &&
    !/[\r\n]/.test(value.data.token)
  ) {
    return value.data.token;
  }

  return null;
}
