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
} from "../../shared/api";

declare global {
  interface Window {
    desktop: {
      getVersion: () => Promise<string>;
      checkApiHealth: () => Promise<ApiConnectionStatus>;
      login: (email: string, password: string) => Promise<DesktopLoginResult>;
      getAuthStatus: () => Promise<DesktopAuthStatus>;
      logout: () => Promise<DesktopAuthStatus>;
      listStudents: (query: DesktopStudentListQuery) => Promise<DesktopStudentListResponse>;
      createStudent: (input: DesktopStudentInput) => Promise<DesktopStudent>;
      updateStudent: (id: number, input: DesktopStudentInput) => Promise<DesktopStudent>;
      deactivateStudent: (id: number) => Promise<DesktopStudent>;
      listHouses: (page: number) => Promise<DesktopHouseListResponse>;
      createHouse: (input: DesktopHouseInput) => Promise<DesktopHouse>;
      updateHouse: (id: number, input: DesktopHouseInput) => Promise<DesktopHouse>;
      deleteHouse: (id: number) => Promise<void>;
      listStudentAssignments: (studentId: number) => Promise<DesktopHouseAssignmentListResponse>;
      assignHouse: (input: DesktopHouseAssignmentInput) => Promise<DesktopHouseAssignment>;
      listEvents: (query: { page: number; status?: string; search?: string }) => Promise<DesktopEventListResponse>;
      createEvent: (input: DesktopEventInput) => Promise<DesktopEvent>;
      updateEvent: (id: number, input: DesktopEventInput) => Promise<DesktopEvent>;
      changeEventStatus: (id: number, status: DesktopEventStatus) => Promise<DesktopEvent>;
      deleteEvent: (id: number) => Promise<void>;
      getEventQrToken: (id: number) => Promise<DesktopEventQrToken>;
      listAttendance: (eventId: number) => Promise<DesktopAttendanceListResponse>;
      getAttendanceSummary: (eventId: number) => Promise<DesktopAttendanceSummary>;
      recordAttendance: (eventId: number, input: DesktopAttendanceInput) => Promise<DesktopAttendanceRecord>;
      correctAttendance: (id: number, reason: string) => Promise<void>;
      listRankings: () => Promise<DesktopRanking[]>;
      listPointRules: () => Promise<DesktopPointRule[]>;
      createPointRule: (input: Omit<DesktopPointRule, "id">) => Promise<DesktopPointRule>;
      updatePointRule: (id: number, input: Partial<Omit<DesktopPointRule, "id">>) => Promise<DesktopPointRule>;
      listPointAwards: (page: number) => Promise<{ data: DesktopPointAward[]; meta: { current_page: number; last_page: number; total: number } }>;
      createPointAward: (input: DesktopPointAwardInput) => Promise<DesktopPointAward>;
      voidPointAward: (id: number, reason: string) => Promise<DesktopPointAward>;
      getMembershipReport: (query: DesktopMembershipReportQuery) => Promise<DesktopMembershipReport>;
      getAttendanceReport: (query: DesktopAttendanceReportQuery) => Promise<DesktopAttendanceReport>;
      listUsers: (query: DesktopUserQuery) => Promise<DesktopUserListResponse>;
      createUser: (input: DesktopUserCreateInput) => Promise<DesktopManagedUser>;
      updateUser: (id: number, input: DesktopUserUpdateInput) => Promise<DesktopManagedUser>;
      approveUser: (id: number) => Promise<DesktopManagedUser>;
      rejectUser: (id: number, reason: string) => Promise<DesktopManagedUser>;
      suspendUser: (id: number, reason: string) => Promise<DesktopManagedUser>;
      reactivateUser: (id: number) => Promise<DesktopManagedUser>;
      sendUserPasswordReset: (id: number) => Promise<string>;
      listAnnouncements: (query: DesktopAnnouncementQuery) => Promise<DesktopAnnouncementListResponse>;
      createAnnouncement: (input: DesktopAnnouncementInput) => Promise<DesktopAnnouncement>;
      updateAnnouncement: (id: number, input: DesktopAnnouncementInput) => Promise<DesktopAnnouncement>;
      publishAnnouncement: (id: number) => Promise<DesktopAnnouncement>;
      archiveAnnouncement: (id: number) => Promise<DesktopAnnouncement>;
      listAuditLogs: (query: DesktopAuditLogQuery) => Promise<DesktopAuditLogListResponse>;
      getAuditLog: (id: number) => Promise<DesktopAuditLog>;
      getAnalytics: (request: DesktopAnalyticsRequest) => Promise<DesktopAnalytics>;
      summarizeReport: (request: DesktopSummaryRequest) => Promise<DesktopAiSummary>;
      listNotifications: (query: DesktopNotificationQuery) => Promise<DesktopNotificationListResponse>;
      markNotificationRead: (id: number) => Promise<DesktopNotification>;
      markAllNotificationsRead: () => Promise<void>;
      updateProfile: (fullName: string) => Promise<DesktopUser>;
      changePassword: (input: DesktopPasswordChange) => Promise<void>;
      linkStudentRecord: (userId: number, input: DesktopStudentLinkInput) => Promise<DesktopLinkedStudent>;
      onAuthExpired: (callback: () => void) => () => void;
    };
  }
}

export {};
