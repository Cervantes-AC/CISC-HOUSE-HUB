import { app, BrowserWindow, ipcMain, safeStorage } from "electron";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  ApiClient,
  ApiHttpError,
  ApiNetworkError,
  ApiResponseError,
  ApiTimeoutError,
} from "./api/ApiClient";
import { ApiConfigurationError, resolveApiConfig } from "./api/apiConfig";
import { DesktopAuthService } from "./auth/DesktopAuthService";
import { allPages } from "../shared/allPages";
import { EncryptedTokenStore } from "./auth/EncryptedTokenStore";
import type {
  ApiConnectionStatus,
  DesktopAttendanceInput,
  DesktopAttendanceListResponse,
  DesktopAttendanceRecord,
  DesktopAttendanceSummary,
  DesktopAuthStatus,
  DesktopAccountStatus,
  DesktopAnnouncement,
  DesktopAnnouncementInput,
  DesktopAnnouncementListResponse,
  DesktopAnnouncementQuery,
  DesktopAnnouncementStatus,
  DesktopAuditLog,
  DesktopAuditLogListResponse,
  DesktopAuditLogQuery,
  DesktopAttendanceReport,
  DesktopAttendanceReportQuery,
  DesktopEvent,
  DesktopEventInput,
  DesktopEventListResponse,
  DesktopEventQrToken,
  DesktopEventStatus,
  DesktopHouse,
  DesktopHouseAssignment,
  DesktopHouseAssignmentInput,
  DesktopHouseAssignmentListResponse,
  DesktopHouseInput,
  DesktopHouseListResponse,
  DesktopMembershipReport,
  DesktopMembershipReportQuery,
  DesktopManagedUser,
  DesktopLinkedStudent,
  DesktopLoginResult,
  DesktopNotification,
  DesktopNotificationListResponse,
  DesktopAiSummary,
  DesktopAnalytics,
  DesktopAnalyticsRequest,
  DesktopSummaryRequest,
  DesktopNotificationQuery,
  DesktopPasswordChange,
  DesktopStudentLinkInput,
  DesktopUser,
  DesktopPointAward,
  DesktopPointAwardInput,
  DesktopPointRule,
  DesktopRanking,
  DesktopStudent,
  DesktopStudentInput,
  DesktopStudentListQuery,
  DesktopStudentListResponse,
  DesktopUserCreateInput,
  DesktopUserListResponse,
  DesktopUserQuery,
  DesktopUserRole,
  DesktopUserUpdateInput,
} from "../shared/api";

/** DESKTOP_API_BASE_URL as it was when the app was built (electron.vite.config.ts). */
declare const __BUILT_IN_API_BASE_URL__: string | undefined;

const currentDirectory = dirname(fileURLToPath(import.meta.url));
let mainWindow: BrowserWindow | null = null;
let apiClient: ApiClient | undefined;
let desktopAuthService: DesktopAuthService | undefined;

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
    event.senderFrame !== event.sender.mainFrame ||
    !isTrustedRendererUrl(event.senderFrame.url)
  ) {
    throw new Error("Untrusted sender requested a desktop capability.");
  }
}

function isTrustedRendererUrl(value: string): boolean {
  const rendererUrl = process.env.ELECTRON_RENDERER_URL;
  if (rendererUrl) {
    try {
      const actual = new URL(value);
      const expected = new URL(rendererUrl);
      return actual.origin === expected.origin && actual.pathname === expected.pathname;
    } catch {
      return false;
    }
  }

  return (
    value ===
    pathToFileURL(join(currentDirectory, "../renderer/index.html")).href
  );
}

function getApiClient(): ApiClient {
  apiClient ??= new ApiClient(
    resolveApiConfig(
      app.isPackaged,
      process.env,
      typeof __BUILT_IN_API_BASE_URL__ === "string" ? __BUILT_IN_API_BASE_URL__ : "",
    ),
  );
  return apiClient;
}

function getDesktopAuthService(): DesktopAuthService {
  desktopAuthService ??= new DesktopAuthService(
    getApiClient(),
    new EncryptedTokenStore(
      join(app.getPath("userData"), "desktop-auth-token"),
      safeStorage,
    ),
    () => {
      mainWindow?.webContents.send("auth:expired");
    },
  );
  return desktopAuthService;
}

ipcMain.handle("app:get-version", (event, ...args: unknown[]) => {
  assertTrustedSender(event);
  if (args.length > 0) {
    throw new Error("The application-version request does not accept arguments.");
  }

  return app.getVersion();
});

ipcMain.handle(
  "auth:login",
  async (
    event,
    ...args: unknown[]
  ): Promise<DesktopLoginResult> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isLoginInput(args[0])) {
      throw new Error("Invalid administrator sign-in request.");
    }

    try {
      return await getDesktopAuthService().login(
        args[0].email,
        args[0].password,
      );
    } catch (error) {
      return {
        status: "error",
        message:
          error instanceof ApiConfigurationError
            ? error.message
            : "The authentication service is not available.",
      };
    }
  },
);

ipcMain.handle(
  "auth:status",
  async (event, ...args: unknown[]): Promise<DesktopAuthStatus> => {
    assertTrustedSender(event);
    if (args.length > 0) {
      throw new Error("The authentication status request does not accept arguments.");
    }

    try {
      return await getDesktopAuthService().getCurrentUser();
    } catch (error) {
      return {
        status: "unavailable",
        message:
          error instanceof ApiConfigurationError
            ? error.message
            : "The administrator session could not be restored.",
      };
    }
  },
);

ipcMain.handle(
  "auth:logout",
  async (event, ...args: unknown[]): Promise<DesktopAuthStatus> => {
    assertTrustedSender(event);
    if (args.length > 0) {
      throw new Error("The logout request does not accept arguments.");
    }

    try {
      return await getDesktopAuthService().logout();
    } catch {
      return {
        status: "unauthenticated",
        message:
          "Signed out in this window. The server could not confirm token revocation.",
      };
    }
  },
);

ipcMain.handle(
  "api:health-check",
  async (event, ...args: unknown[]): Promise<ApiConnectionStatus> => {
    assertTrustedSender(event);
    if (args.length > 0) {
      throw new Error("The API health check does not accept arguments.");
    }

    const checkedAt = new Date().toISOString();
    try {
      const response = await getApiClient().getPublic<HealthResponse>("/health");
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

ipcMain.handle(
  "students:list",
  (event, ...args: unknown[]): Promise<DesktopStudentListResponse> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isStudentListQuery(args[0])) {
      throw new Error("Invalid student-list request.");
    }

    const query = new URLSearchParams({
      page: String(args[0].page),
      per_page: String(args[0].per_page),
    });
    for (const key of ["search", "course"] as const) {
      const value = args[0][key];
      if (value) query.set(key, value);
    }
    for (const key of ["year_level", "house_id"] as const) {
      const value = args[0][key];
      if (value !== undefined) query.set(key, String(value));
    }
    if (args[0].is_active !== undefined) {
      query.set("is_active", String(args[0].is_active));
    }

    return getApiClient()
      .get<unknown>(`/students?${query.toString()}`)
      .then((response) => {
        if (!isStudentListResponse(response)) {
          throw new ApiResponseError("The API returned an invalid student list.");
        }
        return response;
      });
  },
);

ipcMain.handle(
  "students:create",
  (event, ...args: unknown[]): Promise<DesktopStudent> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isStudentInput(args[0], false)) {
      throw new Error("Invalid student creation request.");
    }

    return getApiClient()
      .post<unknown>("/students", args[0])
      .then(readStudentResponse);
  },
);

ipcMain.handle(
  "students:update",
  (event, ...args: unknown[]): Promise<DesktopStudent> => {
    assertTrustedSender(event);
    if (
      args.length !== 2 ||
      !isStudentId(args[0]) ||
      !isStudentInput(args[1], true)
    ) {
      throw new Error("Invalid student update request.");
    }

    return getApiClient()
      .put<unknown>(`/students/${args[0]}`, args[1])
      .then(readStudentResponse);
  },
);

ipcMain.handle(
  "students:deactivate",
  (event, ...args: unknown[]): Promise<DesktopStudent> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isStudentId(args[0])) {
      throw new Error("Invalid student deactivation request.");
    }

    return getApiClient()
      .delete<unknown>(`/students/${args[0]}`)
      .then(readStudentResponse);
  },
);

ipcMain.handle(
  "houses:list",
  (event, ...args: unknown[]): Promise<DesktopHouseListResponse> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !Number.isSafeInteger(args[0]) || Number(args[0]) < 1) {
      throw new Error("Invalid house-list request.");
    }

    return getApiClient()
      .get<unknown>(`/houses?page=${Number(args[0])}&per_page=25`)
      .then((response) => {
        if (!isHouseListResponse(response)) {
          throw new ApiResponseError("The API returned an invalid house list.");
        }
        return response;
      });
  },
);

ipcMain.handle(
  "houses:create",
  (event, ...args: unknown[]): Promise<DesktopHouse> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isHouseInput(args[0])) {
      throw new Error("Invalid house creation request.");
    }

    return getApiClient()
      .post<unknown>("/houses", args[0])
      .then(readHouseResponse);
  },
);

ipcMain.handle(
  "houses:update",
  (event, ...args: unknown[]): Promise<DesktopHouse> => {
    assertTrustedSender(event);
    if (
      args.length !== 2 ||
      !isStudentId(args[0]) ||
      !isHouseInput(args[1])
    ) {
      throw new Error("Invalid house update request.");
    }

    return getApiClient()
      .put<unknown>(`/houses/${args[0]}`, args[1])
      .then(readHouseResponse);
  },
);

ipcMain.handle(
  "houses:delete",
  (event, ...args: unknown[]): Promise<void> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isStudentId(args[0])) {
      throw new Error("Invalid house deletion request.");
    }

    return getApiClient().delete<void>(`/houses/${args[0]}`);
  },
);

ipcMain.handle(
  "assignments:list",
  (event, ...args: unknown[]): Promise<DesktopHouseAssignmentListResponse> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isStudentId(args[0])) {
      throw new Error("Invalid student assignment-history request.");
    }

    return getApiClient()
      .get<unknown>(`/students/${args[0]}/house-assignments?per_page=100`)
      .then((response) => {
        if (!isHouseAssignmentListResponse(response)) {
          throw new ApiResponseError("The API returned invalid assignment history.");
        }
        return response;
      });
  },
);

ipcMain.handle(
  "assignments:create",
  (event, ...args: unknown[]): Promise<DesktopHouseAssignment> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isHouseAssignmentInput(args[0])) {
      throw new Error("Invalid house assignment request.");
    }

    return getApiClient()
      .post<unknown>("/house-assignments", args[0])
      .then(readHouseAssignmentResponse);
  },
);

ipcMain.handle(
  "events:list",
  (event, ...args: unknown[]): Promise<DesktopEventListResponse> => {
    assertTrustedSender(event);
    if (!isEventListQuery(args[0]) || args.length !== 1) {
      throw new Error("Invalid event-list request.");
    }

    const query = new URLSearchParams({
      page: String(args[0].page),
      per_page: "25",
    });
    if (args[0].status) query.set("status", args[0].status);
    if (args[0].search) query.set("search", args[0].search);
    return getApiClient()
      .get<unknown>(`/events?${query.toString()}`)
      .then((response) => {
        if (!isEventListResponse(response)) {
          throw new ApiResponseError("The API returned an invalid event list.");
        }
        return response;
      });
  },
);

ipcMain.handle(
  "events:create",
  (event, ...args: unknown[]): Promise<DesktopEvent> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isEventInput(args[0])) {
      throw new Error("Invalid event creation request.");
    }
    return getApiClient().post<unknown>("/events", args[0]).then(readEventResponse);
  },
);

ipcMain.handle(
  "events:update",
  (event, ...args: unknown[]): Promise<DesktopEvent> => {
    assertTrustedSender(event);
    if (args.length !== 2 || !isStudentId(args[0]) || !isEventInput(args[1])) {
      throw new Error("Invalid event update request.");
    }
    return getApiClient()
      .put<unknown>(`/events/${args[0]}`, args[1])
      .then(readEventResponse);
  },
);

ipcMain.handle(
  "events:status",
  (event, ...args: unknown[]): Promise<DesktopEvent> => {
    assertTrustedSender(event);
    if (args.length !== 2 || !isStudentId(args[0]) || !isEventStatus(args[1])) {
      throw new Error("Invalid event status request.");
    }
    return getApiClient()
      .patch<unknown>(`/events/${args[0]}/status`, { status: args[1] })
      .then(readEventResponse);
  },
);

ipcMain.handle(
  "events:delete",
  (event, ...args: unknown[]): Promise<void> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isStudentId(args[0])) {
      throw new Error("Invalid event deletion request.");
    }
    return getApiClient().delete<void>(`/events/${args[0]}`);
  },
);

ipcMain.handle(
  "events:qr-token",
  (event, ...args: unknown[]): Promise<DesktopEventQrToken> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isStudentId(args[0])) {
      throw new Error("Invalid event QR-token request.");
    }
    return getApiClient()
      .get<unknown>(`/events/${args[0]}/qr-token`)
      .then((response) => {
        if (!isEventQrTokenResponse(response)) {
          throw new ApiResponseError("The API returned an invalid event QR token.");
        }
        return response.data;
      });
  },
);

ipcMain.handle(
  "attendance:list",
  (event, ...args: unknown[]): Promise<DesktopAttendanceListResponse> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isStudentId(args[0])) {
      throw new Error("Invalid attendance-list request.");
    }
    const eventId = args[0];
    return allPages(async (page) => {
      const response = await getApiClient().get<unknown>(
        `/events/${eventId}/attendance?per_page=100&page=${page}`,
      );
      if (!isAttendanceListResponse(response)) {
        throw new ApiResponseError("The API returned an invalid attendance list.");
      }
      return response;
    }).then((data) => ({ data, meta: { current_page: 1, last_page: 1, total: data.length } }));
  },
);

ipcMain.handle(
  "attendance:summary",
  (event, ...args: unknown[]): Promise<DesktopAttendanceSummary> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isStudentId(args[0])) {
      throw new Error("Invalid attendance-summary request.");
    }
    return getApiClient()
      .get<unknown>(`/events/${args[0]}/attendance/summary`)
      .then((response) => {
        if (!isAttendanceSummaryResponse(response)) {
          throw new ApiResponseError("The API returned an invalid attendance summary.");
        }
        return response.data;
      });
  },
);

ipcMain.handle(
  "attendance:record",
  (event, ...args: unknown[]): Promise<DesktopAttendanceRecord> => {
    assertTrustedSender(event);
    if (
      args.length !== 2 ||
      !isStudentId(args[0]) ||
      !isAttendanceInput(args[1])
    ) {
      throw new Error("Invalid manual attendance request.");
    }
    return getApiClient()
      .post<unknown>(`/events/${args[0]}/attendance`, args[1])
      .then(readAttendanceResponse);
  },
);

ipcMain.handle(
  "attendance:correct",
  (event, ...args: unknown[]): Promise<void> => {
    assertTrustedSender(event);
    if (
      args.length !== 2 ||
      !isStudentId(args[0]) ||
      typeof args[1] !== "string" ||
      args[1].trim().length === 0 ||
      args[1].length > 300
    ) {
      throw new Error("Invalid attendance correction request.");
    }
    return getApiClient().delete<void>(`/attendance/${args[0]}`, {
      reason: args[1].trim(),
    });
  },
);

ipcMain.handle("points:rankings", (event, ...args: unknown[]): Promise<DesktopRanking[]> => {
  assertTrustedSender(event);
  if (args.length) throw new Error("The rankings request does not accept arguments.");
  return getApiClient().get<unknown>("/rankings").then((response) => {
    if (
      typeof response !== "object" || response === null || !("data" in response) ||
      !Array.isArray(response.data) || !response.data.every(isRanking)
    ) throw new ApiResponseError("The API returned invalid house rankings.");
    return response.data;
  });
});

ipcMain.handle(
  "reports:membership",
  (event, ...args: unknown[]): Promise<DesktopMembershipReport> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isMembershipReportQuery(args[0])) {
      throw new Error("Invalid membership-report request.");
    }
    const query = new URLSearchParams({
      page: String(args[0].page),
      per_page: String(args[0].per_page),
    });
    if (args[0].house_id !== undefined) query.set("house_id", String(args[0].house_id));
    if (args[0].course !== undefined) query.set("course", args[0].course);
    if (args[0].year_level !== undefined) query.set("year_level", String(args[0].year_level));
    return getApiClient().get<unknown>(`/reports/membership?${query.toString()}`).then((response) => {
      if (!isMembershipReport(response)) {
        throw new ApiResponseError("The API returned an invalid membership report.");
      }
      return response;
    });
  },
);

ipcMain.handle(
  "reports:attendance",
  (event, ...args: unknown[]): Promise<DesktopAttendanceReport> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isAttendanceReportQuery(args[0])) {
      throw new Error("Invalid attendance-report request.");
    }
    const query = new URLSearchParams({ from: args[0].from, to: args[0].to });
    if (args[0].house_id !== undefined) query.set("house_id", String(args[0].house_id));
    if (args[0].event_id !== undefined) query.set("event_id", String(args[0].event_id));
    if (args[0].method !== undefined) query.set("method", args[0].method);
    return getApiClient().get<unknown>(`/reports/attendance?${query.toString()}`).then((response) => {
      if (!isAttendanceReportEnvelope(response)) {
        throw new ApiResponseError("The API returned an invalid attendance report.");
      }
      return response.data;
    });
  },
);

ipcMain.handle(
  "analytics:overview",
  (event, ...args: unknown[]): Promise<DesktopAnalytics> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isAnalyticsRequest(args[0])) throw new Error("Invalid analytics request.");
    return getApiClient().get<unknown>(`/analytics?days=${args[0].days}`).then((response) => {
      if (typeof response !== "object" || response === null || !("data" in response) || !isAnalytics(response.data)) {
        throw new ApiResponseError("The API returned invalid analytics.");
      }
      return response.data;
    }).catch(explain);
  },
);

// A model on a small server can take a while; the normal request limit would cut it off.
const AI_SUMMARY_TIMEOUT_MS = 90_000;

ipcMain.handle(
  "reports:summary",
  (event, ...args: unknown[]): Promise<DesktopAiSummary> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isSummaryRequest(args[0])) throw new Error("Invalid summary request.");
    return getApiClient().postSlow<unknown>("/reports/summary", args[0], AI_SUMMARY_TIMEOUT_MS).then((response) => {
      if (typeof response !== "object" || response === null || !("data" in response) || !isAiSummary(response.data)) {
        throw new ApiResponseError("The API returned an invalid summary.");
      }
      return response.data;
    }).catch(explain);
  },
);

ipcMain.handle(
  "users:list",
  (event, ...args: unknown[]): Promise<DesktopUserListResponse> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isUserQuery(args[0])) {
      throw new Error("Invalid user-directory request.");
    }
    const query = new URLSearchParams({
      page: String(args[0].page),
      per_page: String(args[0].per_page),
    });
    if (args[0].search !== undefined) query.set("search", args[0].search);
    if (args[0].role !== undefined) query.set("role", args[0].role);
    if (args[0].account_status !== undefined) query.set("account_status", args[0].account_status);
    return getApiClient().get<unknown>(`/users?${query.toString()}`).then((response) => {
      if (!isUserListResponse(response)) {
        throw new ApiResponseError("The API returned an invalid user directory.");
      }
      return response;
    });
  },
);

ipcMain.handle(
  "users:create",
  (event, ...args: unknown[]): Promise<DesktopManagedUser> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isUserCreateInput(args[0])) {
      throw new Error("Invalid user-creation request.");
    }
    return getApiClient().post<unknown>("/users", args[0]).then(readManagedUser);
  },
);

ipcMain.handle(
  "users:update",
  (event, ...args: unknown[]): Promise<DesktopManagedUser> => {
    assertTrustedSender(event);
    if (args.length !== 2 || !isStudentId(args[0]) || !isUserUpdateInput(args[1])) {
      throw new Error("Invalid user-update request.");
    }
    return getApiClient().patch<unknown>(`/users/${args[0]}`, args[1]).then(readManagedUser);
  },
);

ipcMain.handle(
  "users:approve",
  (event, ...args: unknown[]): Promise<DesktopManagedUser> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isStudentId(args[0])) throw new Error("Invalid user-approval request.");
    return getApiClient().post<unknown>(`/users/${args[0]}/approve`).then(readManagedUser);
  },
);

ipcMain.handle(
  "users:reject",
  (event, ...args: unknown[]): Promise<DesktopManagedUser> => {
    assertTrustedSender(event);
    if (args.length !== 2 || !isStudentId(args[0]) || !isUserReason(args[1])) {
      throw new Error("Invalid user-rejection request.");
    }
    return getApiClient().post<unknown>(`/users/${args[0]}/reject`, { reason: args[1].trim() }).then(readManagedUser);
  },
);

ipcMain.handle(
  "users:suspend",
  (event, ...args: unknown[]): Promise<DesktopManagedUser> => {
    assertTrustedSender(event);
    if (args.length !== 2 || !isStudentId(args[0]) || !isUserReason(args[1])) {
      throw new Error("Invalid user-suspension request.");
    }
    return getApiClient().post<unknown>(`/users/${args[0]}/suspend`, { reason: args[1].trim() }).then(readManagedUser);
  },
);

ipcMain.handle(
  "users:reactivate",
  (event, ...args: unknown[]): Promise<DesktopManagedUser> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isStudentId(args[0])) throw new Error("Invalid user-reactivation request.");
    return getApiClient().post<unknown>(`/users/${args[0]}/reactivate`).then(readManagedUser);
  },
);

ipcMain.handle(
  "users:password-reset",
  (event, ...args: unknown[]): Promise<string> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isStudentId(args[0])) throw new Error("Invalid password-reset request.");
    return getApiClient().post<unknown>(`/users/${args[0]}/send-password-reset`).then((response) => {
      if (typeof response !== "object" || response === null || !("message" in response) || typeof response.message !== "string") {
        throw new ApiResponseError("The API returned an invalid password-reset response.");
      }
      return response.message;
    });
  },
);

ipcMain.handle(
  "announcements:list",
  (event, ...args: unknown[]): Promise<DesktopAnnouncementListResponse> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isAnnouncementQuery(args[0])) {
      throw new Error("Invalid announcement-list request.");
    }
    const query = new URLSearchParams({
      page: String(args[0].page),
      per_page: String(args[0].per_page),
      status: args[0].status,
    });
    if (args[0].house_id !== undefined) query.set("house_id", String(args[0].house_id));
    return getApiClient().get<unknown>(`/announcements?${query.toString()}`).then((response) => {
      if (!isAnnouncementListResponse(response)) {
        throw new ApiResponseError("The API returned an invalid announcement list.");
      }
      return response;
    });
  },
);

ipcMain.handle(
  "announcements:create",
  (event, ...args: unknown[]): Promise<DesktopAnnouncement> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isAnnouncementInput(args[0])) {
      throw new Error("Invalid announcement-creation request.");
    }
    return getApiClient().post<unknown>("/announcements", args[0]).then(readAnnouncement);
  },
);

ipcMain.handle(
  "announcements:update",
  (event, ...args: unknown[]): Promise<DesktopAnnouncement> => {
    assertTrustedSender(event);
    if (args.length !== 2 || !isStudentId(args[0]) || !isAnnouncementInput(args[1])) {
      throw new Error("Invalid announcement-update request.");
    }
    return getApiClient().patch<unknown>(`/announcements/${args[0]}`, args[1]).then(readAnnouncement);
  },
);

ipcMain.handle(
  "announcements:publish",
  (event, ...args: unknown[]): Promise<DesktopAnnouncement> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isStudentId(args[0])) throw new Error("Invalid announcement-publish request.");
    return getApiClient().post<unknown>(`/announcements/${args[0]}/publish`).then(readAnnouncement);
  },
);

ipcMain.handle(
  "announcements:archive",
  (event, ...args: unknown[]): Promise<DesktopAnnouncement> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isStudentId(args[0])) throw new Error("Invalid announcement-archive request.");
    return getApiClient().post<unknown>(`/announcements/${args[0]}/archive`).then(readAnnouncement);
  },
);

/** The first field message the server gave, for forms where "The given data was invalid." says nothing. */
function explain(error: unknown): never {
  if (error instanceof ApiHttpError) {
    const first = error.errors ? Object.values(error.errors).flat()[0] : undefined;
    throw new Error(first ?? error.message);
  }
  throw error;
}

ipcMain.handle(
  "notifications:list",
  (event, ...args: unknown[]): Promise<DesktopNotificationListResponse> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isNotificationQuery(args[0])) throw new Error("Invalid notification list request.");
    const query = args[0];
    const params = new URLSearchParams({ page: String(query.page), per_page: String(query.per_page) });
    if (query.unread) params.set("unread", "1");
    return getApiClient().get<unknown>(`/notifications?${params}`).then((response) => {
      if (!isNotificationList(response)) throw new ApiResponseError("The API returned an invalid notification list.");
      return response;
    });
  },
);

ipcMain.handle(
  "notifications:mark-read",
  (event, ...args: unknown[]): Promise<DesktopNotification> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isStudentId(args[0])) throw new Error("Invalid notification request.");
    return getApiClient().patch<unknown>(`/notifications/${args[0]}`, { read: true }).then((response) => {
      if (typeof response !== "object" || response === null || !("data" in response) || !isNotification(response.data)) {
        throw new ApiResponseError("The API returned an invalid notification.");
      }
      return response.data;
    });
  },
);

ipcMain.handle(
  "notifications:mark-all-read",
  async (event, ...args: unknown[]): Promise<void> => {
    assertTrustedSender(event);
    if (args.length > 0) throw new Error("Marking notifications read does not accept arguments.");
    await getApiClient().post<unknown>("/notifications/mark-all-read");
  },
);

ipcMain.handle(
  "profile:update",
  async (event, ...args: unknown[]): Promise<DesktopUser> => {
    assertTrustedSender(event);
    if (args.length !== 1 || typeof args[0] !== "string" || args[0].trim().length < 2 || args[0].length > 150) {
      throw new Error("Invalid profile request.");
    }
    try {
      const response = await getApiClient().patch<unknown>("/auth/profile", { full_name: args[0].trim() });
      const data = typeof response === "object" && response !== null && "data" in response ? response.data : null;
      if (
        typeof data !== "object" || data === null ||
        !("id" in data) || !isStudentId(data.id) ||
        !("full_name" in data) || typeof data.full_name !== "string" ||
        !("email" in data) || typeof data.email !== "string"
      ) {
        throw new ApiResponseError("The API returned an invalid profile.");
      }
      return { id: data.id, full_name: data.full_name, email: data.email, role: "admin", is_active: true };
    } catch (error) {
      return explain(error);
    }
  },
);

ipcMain.handle(
  "profile:change-password",
  async (event, ...args: unknown[]): Promise<void> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isPasswordChange(args[0])) throw new Error("Invalid password change request.");
    try {
      await getApiClient().post<unknown>("/auth/change-password", args[0]);
    } catch (error) {
      explain(error);
    }
  },
);

ipcMain.handle(
  "users:link-student",
  async (event, ...args: unknown[]): Promise<DesktopLinkedStudent> => {
    assertTrustedSender(event);
    if (args.length !== 2 || !isStudentId(args[0]) || !isStudentLinkInput(args[1])) {
      throw new Error("Invalid student-record link request.");
    }
    try {
      const response = await getApiClient().post<unknown>(`/users/${args[0]}/link-student-record`, args[1]);
      const student = typeof response === "object" && response !== null && "data" in response &&
        typeof response.data === "object" && response.data !== null && "student" in response.data
        ? response.data.student : null;
      if (
        typeof student !== "object" || student === null ||
        !("id" in student) || !isStudentId(student.id) ||
        !("student_number" in student) || typeof student.student_number !== "string" ||
        !("user_id" in student) || !isStudentId(student.user_id)
      ) {
        throw new ApiResponseError("The API returned an invalid student record.");
      }
      return { id: student.id, student_number: student.student_number, user_id: student.user_id };
    } catch (error) {
      return explain(error);
    }
  },
);

ipcMain.handle(
  "audit-logs:list",
  (event, ...args: unknown[]): Promise<DesktopAuditLogListResponse> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isAuditLogQuery(args[0])) {
      throw new Error("Invalid audit-log list request.");
    }
    const query = new URLSearchParams({
      page: String(args[0].page),
      per_page: String(args[0].per_page),
    });
    for (const key of ["action", "entity_type", "entity_id", "actor_user_id", "from", "to"] as const) {
      const value = args[0][key];
      if (value !== undefined) query.set(key, String(value));
    }
    return getApiClient().get<unknown>(`/audit-logs?${query.toString()}`).then((response) => {
      if (!isAuditLogListResponse(response)) {
        throw new ApiResponseError("The API returned an invalid audit-log list.");
      }
      return response;
    });
  },
);

ipcMain.handle(
  "audit-logs:show",
  (event, ...args: unknown[]): Promise<DesktopAuditLog> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isStudentId(args[0])) {
      throw new Error("Invalid audit-log detail request.");
    }
    return getApiClient().get<unknown>(`/audit-logs/${args[0]}`).then(readAuditLog);
  },
);

ipcMain.handle("points:rules:list", (event, ...args: unknown[]): Promise<DesktopPointRule[]> => {
  assertTrustedSender(event);
  if (args.length) throw new Error("The point-rule list request does not accept arguments.");
  return getApiClient().get<unknown>("/point-rules").then((response) => {
    if (
      typeof response !== "object" || response === null || !("data" in response) ||
      !Array.isArray(response.data) || !response.data.every(isPointRule)
    ) throw new ApiResponseError("The API returned invalid point rules.");
    return response.data;
  });
});

ipcMain.handle(
  "points:rules:create",
  (event, ...args: unknown[]): Promise<DesktopPointRule> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isPointRuleInput(args[0], false)) {
      throw new Error("Invalid point-rule creation request.");
    }
    return getApiClient().post<unknown>("/point-rules", args[0]).then(readPointRule);
  },
);

ipcMain.handle(
  "points:rules:update",
  (event, ...args: unknown[]): Promise<DesktopPointRule> => {
    assertTrustedSender(event);
    if (args.length !== 2 || !isStudentId(args[0]) || !isPointRuleInput(args[1], true)) {
      throw new Error("Invalid point-rule update request.");
    }
    return getApiClient().patch<unknown>(`/point-rules/${args[0]}`, args[1]).then(readPointRule);
  },
);

ipcMain.handle(
  "points:awards:list",
  (event, ...args: unknown[]): Promise<{ data: DesktopPointAward[]; meta: { current_page: number; last_page: number; total: number } }> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !Number.isSafeInteger(args[0]) || Number(args[0]) < 1) {
      throw new Error("Invalid point-award list request.");
    }
    return getApiClient().get<unknown>(`/point-awards?page=${Number(args[0])}&per_page=25`).then((response) => {
      if (!isPointAwardList(response)) throw new ApiResponseError("The API returned an invalid point-award ledger.");
      return response;
    });
  },
);

ipcMain.handle(
  "points:awards:create",
  (event, ...args: unknown[]): Promise<DesktopPointAward> => {
    assertTrustedSender(event);
    if (args.length !== 1 || !isPointAwardInput(args[0])) {
      throw new Error("Invalid point-award request.");
    }
    return getApiClient().post<unknown>("/point-awards", args[0]).then(readPointAward);
  },
);

ipcMain.handle(
  "points:awards:void",
  (event, ...args: unknown[]): Promise<DesktopPointAward> => {
    assertTrustedSender(event);
    if (
      args.length !== 2 || !isStudentId(args[0]) ||
      typeof args[1] !== "string" || !args[1].trim() || args[1].length > 300
    ) throw new Error("Invalid point-award void request.");
    return getApiClient()
      .post<unknown>(`/point-awards/${args[0]}/void`, { void_reason: args[1].trim() })
      .then(readPointAward);
  },
);

function isRanking(value: unknown): value is DesktopRanking {
  return (
    typeof value === "object" && value !== null &&
    "rank" in value && Number.isSafeInteger(value.rank) &&
    "house_id" in value && isStudentId(value.house_id) &&
    "name" in value && typeof value.name === "string" &&
    "total_points" in value && Number.isSafeInteger(value.total_points)
  );
}

function isMembershipReportQuery(value: unknown): value is DesktopMembershipReportQuery {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const query = value as Record<string, unknown>;
  return (
    Object.keys(query).every((key) => ["page", "per_page", "house_id", "course", "year_level"].includes(key)) &&
    Number.isSafeInteger(query.page) && Number(query.page) >= 1 &&
    Number.isSafeInteger(query.per_page) && Number(query.per_page) >= 1 && Number(query.per_page) <= 100 &&
    (query.house_id === undefined || isStudentId(query.house_id)) &&
    (query.course === undefined || (typeof query.course === "string" && query.course.trim().length <= 100)) &&
    (query.year_level === undefined || (Number.isSafeInteger(query.year_level) && Number(query.year_level) >= 1 && Number(query.year_level) <= 7))
  );
}

function isAttendanceReportQuery(value: unknown): value is DesktopAttendanceReportQuery {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const query = value as Record<string, unknown>;
  return (
    Object.keys(query).every((key) => ["from", "to", "house_id", "event_id", "method"].includes(key)) &&
    isDateOnly(query.from) && isDateOnly(query.to) &&
    (query.house_id === undefined || isStudentId(query.house_id)) &&
    (query.event_id === undefined || isStudentId(query.event_id)) &&
    (query.method === undefined || query.method === "manual" || query.method === "qr_geofence")
  );
}

function isDateOnly(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(`${value}T00:00:00Z`));
}

function isMembershipReport(value: unknown): value is DesktopMembershipReport {
  if (
    typeof value !== "object" || value === null ||
    !("data" in value) || !Array.isArray(value.data) || !value.data.every(isStudent) ||
    !("meta" in value) || typeof value.meta !== "object" || value.meta === null
  ) return false;
  const meta = value.meta;
  return (
    "current_page" in meta && Number.isSafeInteger(meta.current_page) &&
    "last_page" in meta && Number.isSafeInteger(meta.last_page) &&
    "total" in meta && Number.isSafeInteger(meta.total) &&
    "generated_at" in meta && typeof meta.generated_at === "string" &&
    "houses" in meta && Array.isArray(meta.houses) && meta.houses.every((house: unknown) =>
      typeof house === "object" && house !== null &&
      "house_id" in house && isStudentId(house.house_id) &&
      "name" in house && typeof house.name === "string" &&
      "members" in house && Number.isSafeInteger(house.members)
    ) &&
    "by_course_year" in meta && Array.isArray(meta.by_course_year) && meta.by_course_year.every((row: unknown) =>
      typeof row === "object" && row !== null &&
      "course" in row && typeof row.course === "string" &&
      "year_level" in row && Number.isSafeInteger(row.year_level) &&
      "members" in row && Number.isSafeInteger(row.members)
    )
  );
}

function isAttendanceReportEnvelope(value: unknown): value is { data: DesktopAttendanceReport } {
  if (typeof value !== "object" || value === null || !("data" in value)) return false;
  const report = value.data;
  if (
    typeof report !== "object" || report === null ||
    !("generated_at" in report) || typeof report.generated_at !== "string" ||
    !("range" in report) || typeof report.range !== "object" || report.range === null ||
    !("filters" in report) || typeof report.filters !== "object" || report.filters === null ||
    !("summary" in report) || typeof report.summary !== "object" || report.summary === null ||
    !("per_house" in report) || !Array.isArray(report.per_house) ||
    !("events" in report) || !Array.isArray(report.events)
  ) return false;
  const range = report.range;
  const filters = report.filters;
  const summary = report.summary;
  return (
    "from" in range && typeof range.from === "string" &&
    "to" in range && typeof range.to === "string" &&
    "house_id" in filters && (isStudentId(filters.house_id) || filters.house_id === null) &&
    "event_id" in filters && (isStudentId(filters.event_id) || filters.event_id === null) &&
    "method" in filters && (filters.method === "manual" || filters.method === "qr_geofence" || filters.method === null) &&
    "events" in summary && Number.isSafeInteger(summary.events) &&
    "records" in summary && Number.isSafeInteger(summary.records) &&
    report.per_house.every((house: unknown) =>
      typeof house === "object" && house !== null &&
      "house_id" in house && isStudentId(house.house_id) &&
      "name" in house && typeof house.name === "string" &&
      "records" in house && Number.isSafeInteger(house.records)
    ) &&
    report.events.every((item: unknown) =>
      typeof item === "object" && item !== null &&
      "event_id" in item && isStudentId(item.event_id) &&
      "title" in item && typeof item.title === "string" &&
      "starts_at" in item && typeof item.starts_at === "string" &&
      "status" in item && typeof item.status === "string" &&
      "records" in item && Number.isSafeInteger(item.records) &&
      "distinct_students" in item && Number.isSafeInteger(item.distinct_students) &&
      "houses" in item && Array.isArray(item.houses) && item.houses.every((house: unknown) =>
        typeof house === "object" && house !== null &&
        "house_id" in house && isStudentId(house.house_id) &&
        "name" in house && typeof house.name === "string" &&
        "present" in house && Number.isSafeInteger(house.present) &&
        "expected_members" in house && Number.isSafeInteger(house.expected_members) &&
        "attendance_rate_pct" in house &&
        ((typeof house.attendance_rate_pct === "number" && Number.isFinite(house.attendance_rate_pct)) || house.attendance_rate_pct === null)
      )
    )
  );
}

function isUserQuery(value: unknown): value is DesktopUserQuery {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const query = value as Record<string, unknown>;
  return (
    Object.keys(query).every((key) => ["page", "per_page", "search", "role", "account_status"].includes(key)) &&
    Number.isSafeInteger(query.page) && Number(query.page) >= 1 &&
    Number.isSafeInteger(query.per_page) && Number(query.per_page) >= 1 && Number(query.per_page) <= 100 &&
    (query.search === undefined || (typeof query.search === "string" && query.search.length <= 150)) &&
    (query.role === undefined || isUserRole(query.role)) &&
    (query.account_status === undefined || isAccountStatus(query.account_status))
  );
}

function isUserCreateInput(value: unknown): value is DesktopUserCreateInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const input = value as Record<string, unknown>;
  return (
    Object.keys(input).every((key) => ["full_name", "email", "role", "officer_house_id"].includes(key)) &&
    typeof input.full_name === "string" && input.full_name.trim().length >= 2 && input.full_name.length <= 150 &&
    typeof input.email === "string" && input.email.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) &&
    isUserRole(input.role) &&
    (input.role === "house_officer" ? isStudentId(input.officer_house_id) : input.officer_house_id === null)
  );
}

function isUserUpdateInput(value: unknown): value is DesktopUserUpdateInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const input = value as Record<string, unknown>;
  return (
    Object.keys(input).every((key) => ["role", "officer_house_id"].includes(key)) &&
    isUserRole(input.role) &&
    (input.role === "house_officer" ? isStudentId(input.officer_house_id) : input.officer_house_id === null)
  );
}

function isUserReason(value: unknown): value is string {
  return typeof value === "string" && value.trim().length >= 3 && value.length <= 300;
}

function isUserRole(value: unknown): value is DesktopUserRole {
  return value === "admin" || value === "house_officer" || value === "faculty" || value === "student";
}

function isAccountStatus(value: unknown): value is DesktopAccountStatus {
  return value === "pending" || value === "active" || value === "suspended" ||
    value === "deactivated" || value === "invited";
}

function isManagedUser(value: unknown): value is DesktopManagedUser {
  return (
    typeof value === "object" && value !== null &&
    "id" in value && isStudentId(value.id) &&
    "full_name" in value && typeof value.full_name === "string" &&
    "email" in value && typeof value.email === "string" &&
    "role" in value && isUserRole(value.role) &&
    "officer_house_id" in value && (isStudentId(value.officer_house_id) || value.officer_house_id === null) &&
    "is_active" in value && typeof value.is_active === "boolean" &&
    "account_status" in value && (isAccountStatus(value.account_status) || value.account_status === null) &&
    "status_reason" in value && (typeof value.status_reason === "string" || value.status_reason === null) &&
    "last_login_at" in value && (typeof value.last_login_at === "string" || value.last_login_at === null) &&
    "created_at" in value && (typeof value.created_at === "string" || value.created_at === null)
  );
}

function isUserListResponse(value: unknown): value is DesktopUserListResponse {
  return (
    typeof value === "object" && value !== null &&
    "data" in value && Array.isArray(value.data) && value.data.every(isManagedUser) &&
    "meta" in value && typeof value.meta === "object" && value.meta !== null &&
    "current_page" in value.meta && Number.isSafeInteger(value.meta.current_page) &&
    "last_page" in value.meta && Number.isSafeInteger(value.meta.last_page) &&
    "total" in value.meta && Number.isSafeInteger(value.meta.total)
  );
}

function readManagedUser(value: unknown): DesktopManagedUser {
  if (typeof value !== "object" || value === null || !("data" in value) || !isManagedUser(value.data)) {
    throw new ApiResponseError("The API returned an invalid user record.");
  }
  return value.data;
}

function isAnnouncementQuery(value: unknown): value is DesktopAnnouncementQuery {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const query = value as Record<string, unknown>;
  return (
    Object.keys(query).every((key) => ["page", "per_page", "status", "house_id"].includes(key)) &&
    Number.isSafeInteger(query.page) && Number(query.page) >= 1 &&
    Number.isSafeInteger(query.per_page) && Number(query.per_page) >= 1 && Number(query.per_page) <= 100 &&
    isAnnouncementStatus(query.status) &&
    (query.house_id === undefined || isStudentId(query.house_id))
  );
}

function isAnnouncementInput(value: unknown): value is DesktopAnnouncementInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const input = value as Record<string, unknown>;
  return (
    Object.keys(input).every((key) => ["title", "body", "house_id", "is_pinned", "expires_at"].includes(key)) &&
    typeof input.title === "string" && input.title.trim().length > 0 && input.title.length <= 200 &&
    typeof input.body === "string" && input.body.trim().length > 0 && input.body.length <= 65535 &&
    (isStudentId(input.house_id) || input.house_id === null) &&
    typeof input.is_pinned === "boolean" &&
    (input.expires_at === null || (typeof input.expires_at === "string" && Number.isFinite(Date.parse(input.expires_at))))
  );
}

function isAnnouncementStatus(value: unknown): value is DesktopAnnouncementStatus {
  return value === "all" || value === "draft" || value === "active" || value === "archived";
}

function isAnnouncement(value: unknown): value is DesktopAnnouncement {
  return (
    typeof value === "object" && value !== null &&
    "id" in value && isStudentId(value.id) &&
    "title" in value && typeof value.title === "string" &&
    "body" in value && typeof value.body === "string" &&
    "house_id" in value && (isStudentId(value.house_id) || value.house_id === null) &&
    "is_pinned" in value && typeof value.is_pinned === "boolean" &&
    "author_id" in value && isStudentId(value.author_id) &&
    "published_at" in value && (typeof value.published_at === "string" || value.published_at === null) &&
    "expires_at" in value && (typeof value.expires_at === "string" || value.expires_at === null) &&
    "is_draft" in value && typeof value.is_draft === "boolean" &&
    "is_active" in value && typeof value.is_active === "boolean" &&
    "is_archived" in value && typeof value.is_archived === "boolean" &&
    "created_at" in value && (typeof value.created_at === "string" || value.created_at === null) &&
    "updated_at" in value && (typeof value.updated_at === "string" || value.updated_at === null) &&
    (!("house" in value) || value.house === null || (
      typeof value.house === "object" && value.house !== null &&
      "name" in value.house && typeof value.house.name === "string"
    )) &&
    (!("author" in value) || value.author === null || (
      typeof value.author === "object" && value.author !== null &&
      "full_name" in value.author && typeof value.author.full_name === "string"
    ))
  );
}

function isAnnouncementListResponse(value: unknown): value is DesktopAnnouncementListResponse {
  return (
    typeof value === "object" && value !== null &&
    "data" in value && Array.isArray(value.data) && value.data.every(isAnnouncement) &&
    "meta" in value && typeof value.meta === "object" && value.meta !== null &&
    "current_page" in value.meta && Number.isSafeInteger(value.meta.current_page) &&
    "last_page" in value.meta && Number.isSafeInteger(value.meta.last_page) &&
    "total" in value.meta && Number.isSafeInteger(value.meta.total)
  );
}

function readAnnouncement(value: unknown): DesktopAnnouncement {
  if (typeof value !== "object" || value === null || !("data" in value) || !isAnnouncement(value.data)) {
    throw new ApiResponseError("The API returned an invalid announcement.");
  }
  return value.data;
}

function isNotification(value: unknown): value is DesktopNotification {
  return (
    typeof value === "object" && value !== null &&
    "id" in value && isStudentId(value.id) &&
    "type" in value && typeof value.type === "string" &&
    "title" in value && typeof value.title === "string" &&
    "body" in value && (typeof value.body === "string" || value.body === null) &&
    "announcement_id" in value && (isStudentId(value.announcement_id) || value.announcement_id === null) &&
    "event_id" in value && (isStudentId(value.event_id) || value.event_id === null) &&
    "scheduled_for" in value && (typeof value.scheduled_for === "string" || value.scheduled_for === null) &&
    "read_at" in value && (typeof value.read_at === "string" || value.read_at === null) &&
    "is_read" in value && typeof value.is_read === "boolean" &&
    "created_at" in value && (typeof value.created_at === "string" || value.created_at === null)
  );
}

function isNotificationList(value: unknown): value is DesktopNotificationListResponse {
  return (
    typeof value === "object" && value !== null &&
    "data" in value && Array.isArray(value.data) && value.data.every(isNotification) &&
    "meta" in value && typeof value.meta === "object" && value.meta !== null &&
    "current_page" in value.meta && Number.isSafeInteger(value.meta.current_page) &&
    "last_page" in value.meta && Number.isSafeInteger(value.meta.last_page) &&
    "total" in value.meta && Number.isSafeInteger(value.meta.total) &&
    "unread_count" in value.meta && Number.isSafeInteger(value.meta.unread_count)
  );
}

function isAnalyticsRequest(value: unknown): value is DesktopAnalyticsRequest {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const input = value as Record<string, unknown>;
  return Object.keys(input).join() === "days" && Number.isSafeInteger(input.days) && Number(input.days) >= 7 && Number(input.days) <= 365;
}

function isSummaryRequest(value: unknown): value is DesktopSummaryRequest {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const input = value as Record<string, unknown>;
  return (
    Object.keys(input).sort().join() === "days,kind" &&
    ["attendance", "membership", "analytics"].includes(String(input.kind)) &&
    Number.isSafeInteger(input.days) && Number(input.days) >= 7 && Number(input.days) <= 365
  );
}

function isAnalytics(value: unknown): value is DesktopAnalytics {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  const totals = v.totals as Record<string, unknown> | undefined;
  return (
    typeof totals === "object" && totals !== null &&
    ["members", "events", "check_ins", "points", "check_in_attempts", "rejected_attempts"].every((k) => Number.isSafeInteger(totals[k])) &&
    Array.isArray(v.houses) && v.houses.every((h) => typeof h === "object" && h !== null && typeof (h as { name?: unknown }).name === "string") &&
    Array.isArray(v.weekly_check_ins) && Array.isArray(v.top_events) && Array.isArray(v.rejections) &&
    typeof v.methods === "object" && v.methods !== null
  );
}

function isAiSummary(value: unknown): value is DesktopAiSummary {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.ai_available === "boolean" && typeof v.notice === "string" &&
    (v.summary === null || typeof v.summary === "string") &&
    (v.model === null || typeof v.model === "string") &&
    Array.isArray(v.insights) && v.insights.every((line) => typeof line === "string")
  );
}

function isNotificationQuery(value: unknown): value is DesktopNotificationQuery {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const query = value as Record<string, unknown>;
  return (
    Object.keys(query).every((key) => ["page", "per_page", "unread"].includes(key)) &&
    Number.isSafeInteger(query.page) && Number(query.page) >= 1 &&
    Number.isSafeInteger(query.per_page) && Number(query.per_page) >= 1 && Number(query.per_page) <= 100 &&
    (query.unread === undefined || typeof query.unread === "boolean")
  );
}

function isPasswordChange(value: unknown): value is DesktopPasswordChange {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const input = value as Record<string, unknown>;
  return (
    Object.keys(input).sort().join() === "current_password,password,password_confirmation" &&
    ["current_password", "password", "password_confirmation"].every(
      (key) => typeof input[key] === "string" && String(input[key]).length > 0 && String(input[key]).length <= 4096,
    )
  );
}

function isStudentLinkInput(value: unknown): value is DesktopStudentLinkInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const input = value as Record<string, unknown>;
  return (
    Object.keys(input).sort().join() === "course,student_number,year_level" &&
    typeof input.student_number === "string" && input.student_number.trim().length > 0 && input.student_number.length <= 20 &&
    typeof input.course === "string" && input.course.trim().length > 0 && input.course.length <= 100 &&
    Number.isSafeInteger(input.year_level) && Number(input.year_level) >= 1 && Number(input.year_level) <= 6
  );
}

function isAuditLogQuery(value: unknown): value is DesktopAuditLogQuery {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const query = value as Record<string, unknown>;
  return (
    Object.keys(query).every((key) => ["page", "per_page", "action", "entity_type", "entity_id", "actor_user_id", "from", "to"].includes(key)) &&
    Number.isSafeInteger(query.page) && Number(query.page) >= 1 &&
    Number.isSafeInteger(query.per_page) && Number(query.per_page) >= 1 && Number(query.per_page) <= 100 &&
    (query.action === undefined || (typeof query.action === "string" && query.action.length <= 120)) &&
    (query.entity_type === undefined || (typeof query.entity_type === "string" && query.entity_type.length <= 120)) &&
    (query.entity_id === undefined || isStudentId(query.entity_id)) &&
    (query.actor_user_id === undefined || isStudentId(query.actor_user_id)) &&
    (query.from === undefined || isDateFilter(query.from)) &&
    (query.to === undefined || isDateFilter(query.to)) &&
    (query.from === undefined || query.to === undefined || Date.parse(query.from) <= Date.parse(query.to))
  );
}

function isDateFilter(value: unknown): value is string {
  return typeof value === "string" && value.length <= 40 && Number.isFinite(Date.parse(value));
}

function isAuditLog(value: unknown): value is DesktopAuditLog {
  return (
    typeof value === "object" && value !== null &&
    "id" in value && isStudentId(value.id) &&
    "action" in value && typeof value.action === "string" &&
    "entity_type" in value && typeof value.entity_type === "string" &&
    "entity_id" in value && (isStudentId(value.entity_id) || value.entity_id === null) &&
    "actor_user_id" in value && (isStudentId(value.actor_user_id) || value.actor_user_id === null) &&
    "old_values" in value && (value.old_values === null || typeof value.old_values === "object") &&
    "new_values" in value && (value.new_values === null || typeof value.new_values === "object") &&
    "ip_address" in value && (typeof value.ip_address === "string" || value.ip_address === null) &&
    "client_platform" in value && (typeof value.client_platform === "string" || value.client_platform === null) &&
    "created_at" in value && (typeof value.created_at === "string" || value.created_at === null) &&
    "actor" in value && (value.actor === null || (
      typeof value.actor === "object" && value.actor !== null &&
      "full_name" in value.actor && typeof value.actor.full_name === "string" &&
      "email" in value.actor && typeof value.actor.email === "string"
    ))
  );
}

function isAuditLogListResponse(value: unknown): value is DesktopAuditLogListResponse {
  return (
    typeof value === "object" && value !== null &&
    "data" in value && Array.isArray(value.data) && value.data.every(isAuditLog) &&
    "meta" in value && typeof value.meta === "object" && value.meta !== null &&
    "current_page" in value.meta && Number.isSafeInteger(value.meta.current_page) &&
    "last_page" in value.meta && Number.isSafeInteger(value.meta.last_page) &&
    "total" in value.meta && Number.isSafeInteger(value.meta.total)
  );
}

function readAuditLog(value: unknown): DesktopAuditLog {
  if (typeof value !== "object" || value === null || !("data" in value) || !isAuditLog(value.data)) {
    throw new ApiResponseError("The API returned an invalid audit-log record.");
  }
  return value.data;
}

function isPointRule(value: unknown): value is DesktopPointRule {
  return (
    typeof value === "object" && value !== null &&
    "id" in value && isStudentId(value.id) &&
    "name" in value && typeof value.name === "string" &&
    "description" in value && (typeof value.description === "string" || value.description === null) &&
    "points" in value && Number.isSafeInteger(value.points) && Number(value.points) !== 0 &&
    "is_active" in value && typeof value.is_active === "boolean"
  );
}

function isPointRuleInput(value: unknown, partial: boolean): boolean {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const input = value as Record<string, unknown>;
  const keys = ["name", "description", "points", "is_active"];
  return (
    Object.keys(input).length > 0 &&
    Object.keys(input).every((key) => keys.includes(key)) &&
    (partial || (typeof input.name === "string" && input.name.trim().length > 0 && input.name.length <= 120)) &&
    (input.name === undefined || (typeof input.name === "string" && input.name.trim().length > 0 && input.name.length <= 120)) &&
    (input.description === undefined || input.description === null || (typeof input.description === "string" && input.description.length <= 2000)) &&
    (input.points === undefined
      ? partial
      : Number.isSafeInteger(input.points) && Number(input.points) !== 0) &&
    (input.is_active === undefined || typeof input.is_active === "boolean")
  );
}

function readPointRule(value: unknown): DesktopPointRule {
  if (typeof value !== "object" || value === null || !("data" in value) || !isPointRule(value.data)) {
    throw new ApiResponseError("The API returned an invalid point rule.");
  }
  return value.data;
}

function isPointAward(value: unknown): value is DesktopPointAward {
  return (
    typeof value === "object" && value !== null &&
    "id" in value && isStudentId(value.id) &&
    "house_id" in value && isStudentId(value.house_id) &&
    "event_id" in value && (isStudentId(value.event_id) || value.event_id === null) &&
    "rule_id" in value && (isStudentId(value.rule_id) || value.rule_id === null) &&
    "points" in value && Number.isSafeInteger(value.points) && Number(value.points) !== 0 &&
    "remarks" in value && typeof value.remarks === "string" &&
    "awarded_at" in value && (typeof value.awarded_at === "string" || value.awarded_at === null) &&
    "voided_at" in value && (typeof value.voided_at === "string" || value.voided_at === null) &&
    "void_reason" in value && (typeof value.void_reason === "string" || value.void_reason === null)
  );
}

function isPointAwardInput(value: unknown): value is DesktopPointAwardInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const input = value as Record<string, unknown>;
  return (
    Object.keys(input).every((key) => ["house_id", "event_id", "rule_id", "points", "remarks"].includes(key)) &&
    isStudentId(input.house_id) &&
    (input.event_id === null || isStudentId(input.event_id)) &&
    (input.rule_id === null || isStudentId(input.rule_id)) &&
    (input.event_id !== null || input.rule_id !== null) &&
    Number.isSafeInteger(input.points) && Number(input.points) !== 0 &&
    typeof input.remarks === "string" && input.remarks.trim().length > 0 && input.remarks.length <= 300
  );
}

function readPointAward(value: unknown): DesktopPointAward {
  if (typeof value !== "object" || value === null || !("data" in value) || !isPointAward(value.data)) {
    throw new ApiResponseError("The API returned an invalid point-award record.");
  }
  return value.data;
}

function isPointAwardList(
  value: unknown,
): value is { data: DesktopPointAward[]; meta: { current_page: number; last_page: number; total: number } } {
  return (
    typeof value === "object" && value !== null &&
    "data" in value && Array.isArray(value.data) && value.data.every(isPointAward) &&
    "meta" in value && typeof value.meta === "object" && value.meta !== null &&
    "current_page" in value.meta && Number.isSafeInteger(value.meta.current_page) &&
    "last_page" in value.meta && Number.isSafeInteger(value.meta.last_page) &&
    "total" in value.meta && Number.isSafeInteger(value.meta.total)
  );
}

function isAttendanceInput(value: unknown): value is DesktopAttendanceInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const input = value as Record<string, unknown>;
  return (
    Object.keys(input).every((key) => ["student_id", "reason"].includes(key)) &&
    isStudentId(input.student_id) &&
    typeof input.reason === "string" &&
    input.reason.trim().length > 0 &&
    input.reason.length <= 300
  );
}

function isAttendanceRecord(value: unknown): value is DesktopAttendanceRecord {
  if (
    typeof value !== "object" || value === null ||
    !("id" in value) || !isStudentId(value.id) ||
    !("event_id" in value) || !isStudentId(value.event_id) ||
    !("student_id" in value) || !isStudentId(value.student_id) ||
    !("house_id" in value) || !isStudentId(value.house_id) ||
    !("method" in value) || (typeof value.method !== "string" && value.method !== null) ||
    !("checked_in_at" in value) || (typeof value.checked_in_at !== "string" && value.checked_in_at !== null) ||
    !("manual_reason" in value) || (typeof value.manual_reason !== "string" && value.manual_reason !== null)
  ) return false;

  if ("student" in value && value.student !== null) {
    if (
      typeof value.student !== "object" ||
      !("student_number" in value.student) ||
      (typeof value.student.student_number !== "string" && value.student.student_number !== null) ||
      !("name" in value.student) ||
      (typeof value.student.name !== "string" && value.student.name !== null)
    ) return false;
  }
  return !("house" in value) || value.house === null || isHouse(value.house);
}

function readAttendanceResponse(value: unknown): DesktopAttendanceRecord {
  if (
    typeof value !== "object" || value === null ||
    !("data" in value) || !isAttendanceRecord(value.data)
  ) throw new ApiResponseError("The API returned an invalid attendance record.");
  return value.data;
}

function isAttendanceListResponse(value: unknown): value is DesktopAttendanceListResponse {
  return (
    typeof value === "object" && value !== null &&
    "data" in value && Array.isArray(value.data) && value.data.every(isAttendanceRecord) &&
    "meta" in value && typeof value.meta === "object" && value.meta !== null &&
    "current_page" in value.meta && Number.isSafeInteger(value.meta.current_page) &&
    "last_page" in value.meta && Number.isSafeInteger(value.meta.last_page) &&
    "total" in value.meta && Number.isSafeInteger(value.meta.total)
  );
}

function isAttendanceSummaryResponse(
  value: unknown,
): value is { data: DesktopAttendanceSummary } {
  return (
    typeof value === "object" && value !== null && "data" in value &&
    typeof value.data === "object" && value.data !== null &&
    "event_id" in value.data && isStudentId(value.data.event_id) &&
    "total" in value.data && Number.isSafeInteger(value.data.total) &&
    "by_house" in value.data && Array.isArray(value.data.by_house) &&
    value.data.by_house.every((row) =>
      typeof row === "object" && row !== null &&
      "house_id" in row && isStudentId(row.house_id) &&
      "present" in row && Number.isSafeInteger(row.present),
    )
  );
}

function isEventStatus(value: unknown): value is DesktopEventStatus {
  return ["draft", "scheduled", "ongoing", "completed", "cancelled"].includes(
    String(value),
  );
}

function isEventListQuery(
  value: unknown,
): value is { page: number; status?: string; search?: string } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const query = value as Record<string, unknown>;
  return (
    Object.keys(query).every((key) => ["page", "status", "search"].includes(key)) &&
    Number.isSafeInteger(query.page) &&
    Number(query.page) > 0 &&
    (query.status === undefined || isEventStatus(query.status)) &&
    (query.search === undefined || (typeof query.search === "string" && query.search.length <= 100))
  );
}

function isEventInput(value: unknown): value is DesktopEventInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const input = value as Record<string, unknown>;
  return (
    Object.keys(input).every((key) =>
      ["title", "description", "venue_name", "starts_at", "ends_at", "venue_latitude", "venue_longitude", "geofence_radius_m", "house_ids"].includes(key),
    ) &&
    isGeofence(input) &&
    typeof input.title === "string" && input.title.trim().length > 0 && input.title.length <= 200 &&
    (input.description === null || typeof input.description === "string") &&
    typeof input.venue_name === "string" && input.venue_name.trim().length > 0 && input.venue_name.length <= 200 &&
    typeof input.starts_at === "string" && Number.isFinite(Date.parse(input.starts_at)) &&
    typeof input.ends_at === "string" && Number.isFinite(Date.parse(input.ends_at)) &&
    Array.isArray(input.house_ids) && input.house_ids.length > 0 &&
    input.house_ids.every(isStudentId) &&
    new Set(input.house_ids).size === input.house_ids.length
  );
}

/** All three or none, with the API's limits (StoreEventRequest). */
function isGeofence(input: Record<string, unknown>): boolean {
  const { venue_latitude: lat, venue_longitude: lng, geofence_radius_m: radius } = input;
  if (lat === null && lng === null && radius === null) return true;
  return (
    typeof lat === "number" && Number.isFinite(lat) && Math.abs(lat) <= 90 &&
    typeof lng === "number" && Number.isFinite(lng) && Math.abs(lng) <= 180 &&
    Number.isSafeInteger(radius) && Number(radius) >= 10 && Number(radius) <= 5000
  );
}

function isEvent(value: unknown): value is DesktopEvent {
  return (
    typeof value === "object" && value !== null &&
    "id" in value && isStudentId(value.id) &&
    "title" in value && typeof value.title === "string" &&
    "description" in value && (typeof value.description === "string" || value.description === null) &&
    "venue_name" in value && typeof value.venue_name === "string" &&
    "starts_at" in value && typeof value.starts_at === "string" &&
    "ends_at" in value && typeof value.ends_at === "string" &&
    "status" in value && isEventStatus(value.status) &&
    (!("houses" in value) || (Array.isArray(value.houses) && value.houses.every(isHouse)))
  );
}

function readEventResponse(value: unknown): DesktopEvent {
  if (typeof value !== "object" || value === null || !("data" in value) || !isEvent(value.data)) {
    throw new ApiResponseError("The API returned an invalid event record.");
  }
  return value.data;
}

function isEventListResponse(value: unknown): value is DesktopEventListResponse {
  return (
    typeof value === "object" && value !== null &&
    "data" in value && Array.isArray(value.data) && value.data.every(isEvent) &&
    "meta" in value && typeof value.meta === "object" && value.meta !== null &&
    "current_page" in value.meta && Number.isSafeInteger(value.meta.current_page) &&
    "last_page" in value.meta && Number.isSafeInteger(value.meta.last_page) &&
    "total" in value.meta && Number.isSafeInteger(value.meta.total)
  );
}

function isEventQrTokenResponse(
  value: unknown,
): value is { data: DesktopEventQrToken } {
  return (
    typeof value === "object" && value !== null && "data" in value &&
    typeof value.data === "object" && value.data !== null &&
    "event_id" in value.data && isStudentId(value.data.event_id) &&
    "token" in value.data && typeof value.data.token === "string" &&
    "short_code" in value.data && typeof value.data.short_code === "string" &&
    "expires_at" in value.data && typeof value.data.expires_at === "string" &&
    "rotation_secs" in value.data && Number.isSafeInteger(value.data.rotation_secs)
  );
}

function isHouseAssignmentInput(value: unknown): value is DesktopHouseAssignmentInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const input = value as Record<string, unknown>;
  return (
    Object.keys(input).every((key) => ["student_id", "house_id", "reason"].includes(key)) &&
    isStudentId(input.student_id) &&
    isStudentId(input.house_id) &&
    (input.reason === null || (typeof input.reason === "string" && input.reason.length <= 300))
  );
}

function isHouseAssignment(value: unknown): value is DesktopHouseAssignment {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    isStudentId(value.id) &&
    "student_id" in value &&
    isStudentId(value.student_id) &&
    "house_id" in value &&
    isStudentId(value.house_id) &&
    "house_name" in value &&
    (typeof value.house_name === "string" || value.house_name === null) &&
    "assigned_at" in value &&
    (typeof value.assigned_at === "string" || value.assigned_at === null) &&
    "ended_at" in value &&
    (typeof value.ended_at === "string" || value.ended_at === null) &&
    "reason" in value &&
    (typeof value.reason === "string" || value.reason === null) &&
    "is_current" in value &&
    typeof value.is_current === "boolean"
  );
}

function readHouseAssignmentResponse(value: unknown): DesktopHouseAssignment {
  if (
    typeof value !== "object" ||
    value === null ||
    !("data" in value) ||
    !isHouseAssignment(value.data)
  ) {
    throw new ApiResponseError("The API returned an invalid assignment record.");
  }
  return value.data;
}

function isHouseAssignmentListResponse(
  value: unknown,
): value is DesktopHouseAssignmentListResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "data" in value &&
    Array.isArray(value.data) &&
    value.data.every(isHouseAssignment) &&
    "meta" in value &&
    typeof value.meta === "object" &&
    value.meta !== null &&
    "current_page" in value.meta &&
    Number.isSafeInteger(value.meta.current_page) &&
    "last_page" in value.meta &&
    Number.isSafeInteger(value.meta.last_page) &&
    "total" in value.meta &&
    Number.isSafeInteger(value.meta.total)
  );
}

function isHouseInput(value: unknown): value is DesktopHouseInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const input = value as Record<string, unknown>;
  return (
    Object.keys(input).every((key) =>
      ["name", "color_hex", "motto", "description"].includes(key),
    ) &&
    typeof input.name === "string" &&
    input.name.trim().length > 0 &&
    input.name.length <= 30 &&
    typeof input.color_hex === "string" &&
    /^#[0-9A-Fa-f]{6}$/.test(input.color_hex) &&
    (input.motto === null ||
      (typeof input.motto === "string" && input.motto.length <= 200)) &&
    (input.description === null ||
      (typeof input.description === "string" && input.description.length <= 2000))
  );
}

function isHouse(value: unknown): value is DesktopHouse {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    isStudentId(value.id) &&
    "name" in value &&
    typeof value.name === "string" &&
    "color_hex" in value &&
    typeof value.color_hex === "string" &&
    /^#[0-9A-Fa-f]{6}$/.test(value.color_hex) &&
    "motto" in value &&
    (typeof value.motto === "string" || value.motto === null) &&
    "description" in value &&
    (typeof value.description === "string" || value.description === null)
  );
}

function readHouseResponse(value: unknown): DesktopHouse {
  if (
    typeof value !== "object" ||
    value === null ||
    !("data" in value) ||
    !isHouse(value.data)
  ) {
    throw new ApiResponseError("The API returned an invalid house record.");
  }
  return value.data;
}

function isHouseListResponse(value: unknown): value is DesktopHouseListResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "data" in value &&
    Array.isArray(value.data) &&
    value.data.every(isHouse) &&
    "meta" in value &&
    typeof value.meta === "object" &&
    value.meta !== null &&
    "current_page" in value.meta &&
    Number.isSafeInteger(value.meta.current_page) &&
    "last_page" in value.meta &&
    Number.isSafeInteger(value.meta.last_page) &&
    "total" in value.meta &&
    Number.isSafeInteger(value.meta.total)
  );
}

function isStudentId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function isStudentListQuery(value: unknown): value is DesktopStudentListQuery {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const query = value as Record<string, unknown>;
  return (
    Object.keys(query).every((key) =>
      ["page", "per_page", "search", "course", "year_level", "house_id", "is_active"].includes(key),
    ) &&
    Number.isSafeInteger(query.page) &&
    Number(query.page) > 0 &&
    Number.isSafeInteger(query.per_page) &&
    Number(query.per_page) >= 1 &&
    Number(query.per_page) <= 100 &&
    (query.search === undefined || (typeof query.search === "string" && query.search.length <= 100)) &&
    (query.course === undefined || (typeof query.course === "string" && query.course.length <= 100)) &&
    (query.year_level === undefined ||
      (Number.isSafeInteger(query.year_level) && Number(query.year_level) >= 1 && Number(query.year_level) <= 6)) &&
    (query.house_id === undefined || isStudentId(query.house_id)) &&
    (query.is_active === undefined || typeof query.is_active === "boolean")
  );
}

function isStudentInput(value: unknown, allowStatus: boolean): value is DesktopStudentInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const input = value as Record<string, unknown>;
  const keys = [
    "student_number",
    "first_name",
    "middle_name",
    "last_name",
    "course",
    "year_level",
  ];
  if (allowStatus) keys.push("is_active");

  return (
    Object.keys(input).every((key) => keys.includes(key)) &&
    typeof input.student_number === "string" &&
    input.student_number.trim().length > 0 &&
    input.student_number.length <= 20 &&
    typeof input.first_name === "string" &&
    input.first_name.trim().length > 0 &&
    input.first_name.length <= 80 &&
    (input.middle_name === null ||
      (typeof input.middle_name === "string" && input.middle_name.length <= 80)) &&
    typeof input.last_name === "string" &&
    input.last_name.trim().length > 0 &&
    input.last_name.length <= 80 &&
    typeof input.course === "string" &&
    input.course.trim().length > 0 &&
    input.course.length <= 100 &&
    Number.isSafeInteger(input.year_level) &&
    Number(input.year_level) >= 1 &&
    Number(input.year_level) <= 6 &&
    (input.is_active === undefined || (allowStatus && typeof input.is_active === "boolean"))
  );
}

function isStudent(value: unknown): value is DesktopStudent {
  if (
    typeof value !== "object" ||
    value === null ||
    !("id" in value) ||
    !isStudentId(value.id) ||
    !("student_number" in value) ||
    typeof value.student_number !== "string" ||
    !("first_name" in value) ||
    typeof value.first_name !== "string" ||
    !("middle_name" in value) ||
    (typeof value.middle_name !== "string" && value.middle_name !== null) ||
    !("last_name" in value) ||
    typeof value.last_name !== "string" ||
    !("full_name" in value) ||
    typeof value.full_name !== "string" ||
    !("course" in value) ||
    typeof value.course !== "string" ||
    !("year_level" in value) ||
    !Number.isSafeInteger(value.year_level) ||
    !("is_active" in value) ||
    typeof value.is_active !== "boolean"
  ) {
    return false;
  }

  if (!("house" in value) || value.house === null) return true;
  return (
    typeof value.house === "object" &&
    value.house !== null &&
    "house_id" in value.house &&
    isStudentId(value.house.house_id) &&
    "house_name" in value.house &&
    (typeof value.house.house_name === "string" || value.house.house_name === null)
  );
}

function readStudentResponse(value: unknown): DesktopStudent {
  if (
    typeof value !== "object" ||
    value === null ||
    !("data" in value) ||
    !isStudent(value.data)
  ) {
    throw new ApiResponseError("The API returned an invalid student record.");
  }
  return value.data;
}

function isStudentListResponse(value: unknown): value is DesktopStudentListResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "data" in value &&
    Array.isArray(value.data) &&
    value.data.every(isStudent) &&
    "meta" in value &&
    typeof value.meta === "object" &&
    value.meta !== null &&
    "current_page" in value.meta &&
    Number.isSafeInteger(value.meta.current_page) &&
    "last_page" in value.meta &&
    Number.isSafeInteger(value.meta.last_page) &&
    "total" in value.meta &&
    Number.isSafeInteger(value.meta.total)
  );
}

function isLoginInput(
  value: unknown,
): value is { email: string; password: string } {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value) ||
    Object.keys(value).length !== 2 ||
    !("email" in value) ||
    !("password" in value) ||
    typeof value.email !== "string" ||
    typeof value.password !== "string"
  ) {
    return false;
  }

  return (
    value.email.length <= 255 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email) &&
    value.password.length >= 8 &&
    value.password.length <= 4096
  );
}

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
  const window = new BrowserWindow({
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

  window.webContents.on(
    "did-fail-load",
    (_event, errorCode, errorDescription, validatedURL) => {
      console.error(
        `Renderer failed to load (${errorCode}): ${errorDescription} [${validatedURL}]`,
      );
    },
  );
  window.webContents.on("will-navigate", (event, url) => {
    if (!isTrustedRendererUrl(url)) {
      event.preventDefault();
    }
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow = window;

  const rendererUrl = process.env.ELECTRON_RENDERER_URL;
  const loadPage = rendererUrl
    ? window.loadURL(rendererUrl)
    : window.loadFile(join(currentDirectory, "../renderer/index.html"));

  void loadPage.catch((error: unknown) => {
    console.error("Could not load the desktop renderer:", error);
  });

  window.on("closed", () => {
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
