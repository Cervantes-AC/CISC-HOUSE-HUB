export type Role = 'house_officer' | 'student';

export function isMobileRole(role: string): role is Role {
  return role === 'house_officer' || role === 'student';
}

export interface StudentProfile {
  id: number;
  student_number: string;
  full_name: string;
  course: string | null;
  year_level: number | null;
  house?: {
    assignment_id: number;
    house_id: number;
    house_name: string | null;
    assigned_at: string | null;
  };
}

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: Role;
  officer_house_id: number | null;
  is_active: boolean;
  account_status: string | null;
  student: StudentProfile | null;
}

export interface TokenResponse {
  token: string;
  token_type: string;
  expires_at: string | null;
  user: User;
}
export interface House {
  id: number;
  name: string;
  color_hex: string | null;
  motto: string | null;
}

export interface Ranking {
  rank: number;
  house_id: number;
  name: string;
  total_points: number;
}

export type EventStatus = 'draft' | 'scheduled' | 'ongoing' | 'completed' | 'cancelled';

export interface EventItem {
  id: number;
  title: string;
  description: string | null;
  venue_name: string;
  venue_latitude: number | null;
  venue_longitude: number | null;
  geofence_radius_m: number | null;
  max_gps_accuracy_m: number | null;
  starts_at: string;
  ends_at: string;
  checkin_opens_at: string | null;
  checkin_closes_at: string | null;
  status: EventStatus;
  houses?: House[];
}

export interface NotificationItem {
  id: number;
  type: string;
  title: string;
  body: string | null;
  event_id: number | null;
  scheduled_for: string | null;
  is_read: boolean;
  created_at: string | null;
}

export interface Announcement {
  id: number;
  title: string;
  body: string;
  house_id: number | null;
  house?: House | null;
  is_pinned: boolean;
  published_at: string | null;
}

/** GET /events/{id}/qr-token: the code an officer's phone shows. Never includes the secret. */
export interface QrToken {
  event_id: number;
  token: string;
  short_code: string;
  window: number;
  expires_at: string;
  rotation_secs: number;
}