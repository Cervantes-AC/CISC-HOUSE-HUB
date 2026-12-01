import { contextBridge, ipcRenderer } from "electron";
import type {
  ApiConnectionStatus,
  DesktopAttendanceInput,
  DesktopAttendanceListResponse,
  DesktopAttendanceRecord,
  DesktopAttendanceSummary,
  DesktopAuthStatus,
  DesktopAnnouncement,
  DesktopAnnouncementInput,
  DesktopAnnouncementListResponse,
  DesktopAnnouncementQuery,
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
  DesktopLoginResult,
  DesktopMembershipReport,
  DesktopMembershipReportQuery,
  DesktopManagedUser,
  DesktopLinkedStudent,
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
  DesktopUserUpdateInput,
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
    listStudents: (query: DesktopStudentListQuery) =>
      ipcRenderer.invoke("students:list", query) as Promise<DesktopStudentListResponse>,
    createStudent: (input: DesktopStudentInput) =>
      ipcRenderer.invoke("students:create", input) as Promise<DesktopStudent>,
    updateStudent: (id: number, input: DesktopStudentInput) =>
      ipcRenderer.invoke("students:update", id, input) as Promise<DesktopStudent>,
    deactivateStudent: (id: number) =>
      ipcRenderer.invoke("students:deactivate", id) as Promise<DesktopStudent>,
    listHouses: (page: number) =>
      ipcRenderer.invoke("houses:list", page) as Promise<DesktopHouseListResponse>,
    createHouse: (input: DesktopHouseInput) =>
      ipcRenderer.invoke("houses:create", input) as Promise<DesktopHouse>,
    updateHouse: (id: number, input: DesktopHouseInput) =>
      ipcRenderer.invoke("houses:update", id, input) as Promise<DesktopHouse>,
    deleteHouse: (id: number) =>
      ipcRenderer.invoke("houses:delete", id) as Promise<void>,
    listStudentAssignments: (studentId: number) =>
      ipcRenderer.invoke("assignments:list", studentId) as Promise<DesktopHouseAssignmentListResponse>,
    assignHouse: (input: DesktopHouseAssignmentInput) =>
      ipcRenderer.invoke("assignments:create", input) as Promise<DesktopHouseAssignment>,
    listEvents: (query: { page: number; status?: string; search?: string }) =>
      ipcRenderer.invoke("events:list", query) as Promise<DesktopEventListResponse>,
    createEvent: (input: DesktopEventInput) =>
      ipcRenderer.invoke("events:create", input) as Promise<DesktopEvent>,
    updateEvent: (id: number, input: DesktopEventInput) =>
      ipcRenderer.invoke("events:update", id, input) as Promise<DesktopEvent>,
    changeEventStatus: (id: number, status: DesktopEventStatus) =>
      ipcRenderer.invoke("events:status", id, status) as Promise<DesktopEvent>,
    deleteEvent: (id: number) =>
      ipcRenderer.invoke("events:delete", id) as Promise<void>,
    getEventQrToken: (id: number) =>
      ipcRenderer.invoke("events:qr-token", id) as Promise<DesktopEventQrToken>,
    listAttendance: (eventId: number) =>
      ipcRenderer.invoke("attendance:list", eventId) as Promise<DesktopAttendanceListResponse>,
    getAttendanceSummary: (eventId: number) =>
      ipcRenderer.invoke("attendance:summary", eventId) as Promise<DesktopAttendanceSummary>,
    recordAttendance: (eventId: number, input: DesktopAttendanceInput) =>
      ipcRenderer.invoke("attendance:record", eventId, input) as Promise<DesktopAttendanceRecord>,
    correctAttendance: (id: number, reason: string) =>
      ipcRenderer.invoke("attendance:correct", id, reason) as Promise<void>,
    listRankings: () => ipcRenderer.invoke("points:rankings") as Promise<DesktopRanking[]>,
    listPointRules: () => ipcRenderer.invoke("points:rules:list") as Promise<DesktopPointRule[]>,
    createPointRule: (input: Omit<DesktopPointRule, "id">) =>
      ipcRenderer.invoke("points:rules:create", input) as Promise<DesktopPointRule>,
    updatePointRule: (id: number, input: Partial<Omit<DesktopPointRule, "id">>) =>
      ipcRenderer.invoke("points:rules:update", id, input) as Promise<DesktopPointRule>,
    listPointAwards: (page: number) =>
      ipcRenderer.invoke("points:awards:list", page) as Promise<{ data: DesktopPointAward[]; meta: { current_page: number; last_page: number; total: number } }>,
    createPointAward: (input: DesktopPointAwardInput) =>
      ipcRenderer.invoke("points:awards:create", input) as Promise<DesktopPointAward>,
    voidPointAward: (id: number, reason: string) =>
      ipcRenderer.invoke("points:awards:void", id, reason) as Promise<DesktopPointAward>,
    getMembershipReport: (query: DesktopMembershipReportQuery) =>
      ipcRenderer.invoke("reports:membership", query) as Promise<DesktopMembershipReport>,
    getAttendanceReport: (query: DesktopAttendanceReportQuery) =>
      ipcRenderer.invoke("reports:attendance", query) as Promise<DesktopAttendanceReport>,
    listUsers: (query: DesktopUserQuery) =>
      ipcRenderer.invoke("users:list", query) as Promise<DesktopUserListResponse>,
    createUser: (input: DesktopUserCreateInput) =>
      ipcRenderer.invoke("users:create", input) as Promise<DesktopManagedUser>,
    updateUser: (id: number, input: DesktopUserUpdateInput) =>
      ipcRenderer.invoke("users:update", id, input) as Promise<DesktopManagedUser>,
    approveUser: (id: number) =>
      ipcRenderer.invoke("users:approve", id) as Promise<DesktopManagedUser>,
    rejectUser: (id: number, reason: string) =>
      ipcRenderer.invoke("users:reject", id, reason) as Promise<DesktopManagedUser>,
    suspendUser: (id: number, reason: string) =>
      ipcRenderer.invoke("users:suspend", id, reason) as Promise<DesktopManagedUser>,
    reactivateUser: (id: number) =>
      ipcRenderer.invoke("users:reactivate", id) as Promise<DesktopManagedUser>,
    sendUserPasswordReset: (id: number) =>
      ipcRenderer.invoke("users:password-reset", id) as Promise<string>,
    listAnnouncements: (query: DesktopAnnouncementQuery) =>
      ipcRenderer.invoke("announcements:list", query) as Promise<DesktopAnnouncementListResponse>,
    createAnnouncement: (input: DesktopAnnouncementInput) =>
      ipcRenderer.invoke("announcements:create", input) as Promise<DesktopAnnouncement>,
    updateAnnouncement: (id: number, input: DesktopAnnouncementInput) =>
      ipcRenderer.invoke("announcements:update", id, input) as Promise<DesktopAnnouncement>,
    publishAnnouncement: (id: number) =>
      ipcRenderer.invoke("announcements:publish", id) as Promise<DesktopAnnouncement>,
    archiveAnnouncement: (id: number) =>
      ipcRenderer.invoke("announcements:archive", id) as Promise<DesktopAnnouncement>,
    listAuditLogs: (query: DesktopAuditLogQuery) =>
      ipcRenderer.invoke("audit-logs:list", query) as Promise<DesktopAuditLogListResponse>,
    getAuditLog: (id: number) =>
      ipcRenderer.invoke("audit-logs:show", id) as Promise<DesktopAuditLog>,
    getAnalytics: (request: DesktopAnalyticsRequest) =>
      ipcRenderer.invoke("analytics:overview", request) as Promise<DesktopAnalytics>,
    summarizeReport: (request: DesktopSummaryRequest) =>
      ipcRenderer.invoke("reports:summary", request) as Promise<DesktopAiSummary>,
    listNotifications: (query: DesktopNotificationQuery) =>
      ipcRenderer.invoke("notifications:list", query) as Promise<DesktopNotificationListResponse>,
    markNotificationRead: (id: number) =>
      ipcRenderer.invoke("notifications:mark-read", id) as Promise<DesktopNotification>,
    markAllNotificationsRead: () =>
      ipcRenderer.invoke("notifications:mark-all-read") as Promise<void>,
    updateProfile: (fullName: string) =>
      ipcRenderer.invoke("profile:update", fullName) as Promise<DesktopUser>,
    changePassword: (input: DesktopPasswordChange) =>
      ipcRenderer.invoke("profile:change-password", input) as Promise<void>,
    linkStudentRecord: (userId: number, input: DesktopStudentLinkInput) =>
      ipcRenderer.invoke("users:link-student", userId, input) as Promise<DesktopLinkedStudent>,
    onAuthExpired: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on("auth:expired", handler);
      return () => ipcRenderer.removeListener("auth:expired", handler);
    },
  }),
);
