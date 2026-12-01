export type ApiConnectionStatus =
  | { status: "checking" }
  | { status: "connected"; checkedAt: string }
  | { status: "disconnected"; checkedAt: string; message: string };

export interface DesktopUser {
  id: number;
  full_name: string;
  email: string;
  role: "admin";
  is_active: true;
}

// Mirrors backend/app/Enums/DesktopPermission.php (tests/permission-parity.test.cjs).
export const DESKTOP_PERMISSIONS = [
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
] as const;

export type DesktopPermission = (typeof DESKTOP_PERMISSIONS)[number];

export type DesktopAuthStatus =
  | {
      status: "authenticated";
      user: DesktopUser;
      permissions: DesktopPermission[];
      persistence: "secure" | "memory-only";
      message?: string;
    }
  | { status: "unauthenticated"; message?: string }
  | { status: "unavailable"; message: string };

export type DesktopLoginResult =
  | Extract<DesktopAuthStatus, { status: "authenticated" }>
  | {
      status: "error";
      message: string;
      errors?: Partial<Record<"email" | "password", string>>;
    };

export interface DesktopStudent {
  id: number;
  student_number: string;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  full_name: string;
  course: string;
  year_level: number;
  is_active: boolean;
  house?: {
    house_id: number;
    house_name: string | null;
  } | null;
}

export interface DesktopStudentInput {
  student_number: string;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  course: string;
  year_level: number;
  is_active?: boolean;
}

export interface DesktopStudentListQuery {
  page: number;
  per_page: number;
  search?: string;
  course?: string;
  year_level?: number;
  house_id?: number;
  is_active?: boolean;
}

export interface DesktopStudentListResponse {
  data: DesktopStudent[];
  meta: {
    current_page: number;
    last_page: number;
    total: number;
  };
}

export interface DesktopHouse {
  id: number;
  name: string;
  color_hex: string;
  motto: string | null;
  description: string | null;
}

export interface DesktopHouseInput {
  name: string;
  color_hex: string;
  motto: string | null;
  description: string | null;
}

export interface DesktopHouseListResponse {
  data: DesktopHouse[];
  meta: {
    current_page: number;
    last_page: number;
    total: number;
  };
}

export interface DesktopHouseAssignment {
  id: number;
  student_id: number;
  house_id: number;
  house_name: string | null;
  assigned_at: string | null;
  ended_at: string | null;
  reason: string | null;
  is_current: boolean;
}

export interface DesktopHouseAssignmentInput {
  student_id: number;
  house_id: number;
  reason: string | null;
}

export interface DesktopHouseAssignmentListResponse {
  data: DesktopHouseAssignment[];
  meta: {
    current_page: number;
    last_page: number;
    total: number;
  };
}

export type DesktopEventStatus =
  | "draft"
  | "scheduled"
  | "ongoing"
  | "completed"
  | "cancelled";

export interface DesktopEvent {
  id: number;
  title: string;
  description: string | null;
  venue_name: string;
  starts_at: string;
  ends_at: string;
  status: DesktopEventStatus;
  // The API sends decimals as strings.
  venue_latitude?: string | number | null;
  venue_longitude?: string | number | null;
  geofence_radius_m?: number | null;
  houses?: DesktopHouse[];
}

export interface DesktopEventInput {
  title: string;
  description: string | null;
  venue_name: string;
  starts_at: string;
  ends_at: string;
  venue_latitude: number | null;
  venue_longitude: number | null;
  geofence_radius_m: number | null;
  house_ids: number[];
}

export interface DesktopEventListResponse {
  data: DesktopEvent[];
  meta: {
    current_page: number;
    last_page: number;
    total: number;
  };
}

export interface DesktopEventQrToken {
  event_id: number;
  token: string;
  short_code: string;
  expires_at: string;
  rotation_secs: number;
}

export interface DesktopAttendanceRecord {
  id: number;
  event_id: number;
  student_id: number;
  house_id: number;
  method: string | null;
  checked_in_at: string | null;
  manual_reason: string | null;
  student?: { student_number: string | null; name: string | null };
  house?: DesktopHouse;
}

export interface DesktopAttendanceInput {
  student_id: number;
  reason: string;
}

export interface DesktopAttendanceListResponse {
  data: DesktopAttendanceRecord[];
  meta: {
    current_page: number;
    last_page: number;
    total: number;
  };
}

export interface DesktopAttendanceSummary {
  event_id: number;
  total: number;
  by_house: Array<{ house_id: number; present: number }>;
}

export interface DesktopPointRule {
  id: number;
  name: string;
  description: string | null;
  points: number;
  is_active: boolean;
}

export interface DesktopPointAward {
  id: number;
  house_id: number;
  event_id: number | null;
  rule_id: number | null;
  points: number;
  remarks: string;
  awarded_at: string | null;
  voided_at: string | null;
  void_reason: string | null;
  house?: { name: string };
  event?: { title: string };
  rule?: { name: string };
}

export interface DesktopRanking {
  rank: number;
  house_id: number;
  name: string;
  total_points: number;
}

export interface DesktopMembershipReportQuery {
  page: number;
  per_page: number;
  house_id?: number;
  course?: string;
  year_level?: number;
}

export interface DesktopMembershipReport {
  data: DesktopStudent[];
  meta: {
    current_page: number;
    last_page: number;
    total: number;
    generated_at: string;
    houses: Array<{ house_id: number; name: string; members: number }>;
    by_course_year: Array<{ course: string; year_level: number; members: number }>;
  };
}

export interface DesktopAttendanceReportQuery {
  from: string;
  to: string;
  house_id?: number;
  event_id?: number;
  method?: "qr_geofence" | "manual";
}

export interface DesktopAttendanceReport {
  generated_at: string;
  range: { from: string; to: string };
  filters: {
    house_id: number | null;
    event_id: number | null;
    method: "qr_geofence" | "manual" | null;
  };
  summary: { events: number; records: number };
  per_house: Array<{ house_id: number; name: string; records: number }>;
  events: Array<{
    event_id: number;
    title: string;
    starts_at: string;
    status: string;
    records: number;
    distinct_students: number;
    houses: Array<{
      house_id: number;
      name: string;
      present: number;
      expected_members: number;
      attendance_rate_pct: number | null;
    }>;
  }>;
}

export type DesktopUserRole = "admin" | "house_officer" | "faculty" | "student";
export type DesktopAccountStatus = "pending" | "active" | "suspended" | "deactivated" | "invited";

export interface DesktopNotification {
  id: number;
  type: string;
  title: string;
  body: string | null;
  announcement_id: number | null;
  event_id: number | null;
  scheduled_for: string | null;
  read_at: string | null;
  is_read: boolean;
  created_at: string | null;
}

export interface DesktopNotificationQuery {
  page: number;
  per_page: number;
  unread?: boolean;
}

export interface DesktopNotificationListResponse {
  data: DesktopNotification[];
  meta: { current_page: number; last_page: number; total: number; unread_count: number };
}

export interface DesktopPasswordChange {
  current_password: string;
  password: string;
  password_confirmation: string;
}

export interface DesktopStudentLinkInput {
  student_number: string;
  course: string;
  year_level: number;
}

export interface DesktopLinkedStudent {
  id: number;
  student_number: string;
  user_id: number;
}

export interface DesktopManagedUser {
  id: number;
  full_name: string;
  email: string;
  role: DesktopUserRole;
  officer_house_id: number | null;
  is_active: boolean;
  account_status: DesktopAccountStatus | null;
  status_reason: string | null;
  last_login_at: string | null;
  created_at: string | null;
}

export interface DesktopUserQuery {
  page: number;
  per_page: number;
  search?: string;
  role?: DesktopUserRole;
  account_status?: DesktopAccountStatus;
}

export interface DesktopUserListResponse {
  data: DesktopManagedUser[];
  meta: { current_page: number; last_page: number; total: number };
}

export interface DesktopUserCreateInput {
  full_name: string;
  email: string;
  role: DesktopUserRole;
  officer_house_id: number | null;
}

export interface DesktopUserUpdateInput {
  role: DesktopUserRole;
  officer_house_id: number | null;
}

export type DesktopAnnouncementStatus = "all" | "draft" | "active" | "archived";

export interface DesktopAnnouncement {
  id: number;
  title: string;
  body: string;
  house_id: number | null;
  is_pinned: boolean;
  author_id: number;
  house?: { name: string } | null;
  author?: { full_name: string } | null;
  published_at: string | null;
  expires_at: string | null;
  is_draft: boolean;
  is_active: boolean;
  is_archived: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export interface DesktopAnnouncementInput {
  title: string;
  body: string;
  house_id: number | null;
  is_pinned: boolean;
  expires_at: string | null;
}

export interface DesktopAnnouncementListResponse {
  data: DesktopAnnouncement[];
  meta: { current_page: number; last_page: number; total: number };
}

export interface DesktopAnnouncementQuery {
  page: number;
  per_page: number;
  status: DesktopAnnouncementStatus;
  house_id?: number;
}

export interface DesktopAuditLog {
  id: number;
  action: string;
  entity_type: string;
  entity_id: number | null;
  actor: { full_name: string; email: string } | null;
  actor_user_id: number | null;
  old_values: unknown;
  new_values: unknown;
  ip_address: string | null;
  client_platform: string | null;
  created_at: string | null;
}

export interface DesktopAuditLogQuery {
  page: number;
  per_page: number;
  action?: string;
  entity_type?: string;
  entity_id?: number;
  actor_user_id?: number;
  from?: string;
  to?: string;
}

export interface DesktopAuditLogListResponse {
  data: DesktopAuditLog[];
  meta: { current_page: number; last_page: number; total: number };
}

export interface DesktopPointAwardInput {
  house_id: number;
  event_id: number | null;
  rule_id: number | null;
  points: number;
  remarks: string;
}

export type DesktopSummaryKind = "attendance" | "membership" | "analytics";

export interface DesktopAnalyticsRequest {
  days: number;
}

export interface DesktopAnalytics {
  totals: {
    members: number;
    events: number;
    check_ins: number;
    points: number;
    check_in_attempts: number;
    rejected_attempts: number;
  };
  houses: {
    house_id: number;
    name: string;
    members: number;
    check_ins: number;
    active_members: number;
    participation_pct: number | null;
    points: number;
  }[];
  weekly_check_ins: { week: string; check_ins: number }[];
  top_events: { event_id: number; title: string; check_ins: number }[];
  methods: Record<string, number>;
  rejections: { reason: string; count: number }[];
}

export interface DesktopSummaryRequest {
  kind: DesktopSummaryKind;
  days: number;
}

export interface DesktopAiSummary {
  kind: DesktopSummaryKind;
  generated_at: string;
  machine_generated: boolean;
  ai_available: boolean;
  model: string | null;
  summary: string | null;
  notice: string;
  insights: string[];
}
