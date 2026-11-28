import type {
  ApiConnectionStatus,
  DesktopAttendanceInput,
  DesktopAttendanceListResponse,
  DesktopAttendanceRecord,
  DesktopAttendanceSummary,
  DesktopAuthStatus,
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
  DesktopPointAward,
  DesktopPointAwardInput,
  DesktopPointRule,
  DesktopRanking,
  DesktopStudent,
  DesktopStudentInput,
  DesktopStudentListQuery,
  DesktopStudentListResponse,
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
      onAuthExpired: (callback: () => void) => () => void;
    };
  }
}

export {};
