// Calls for what an officer, and every signed-in person, can do from the phone. Each is one request.
import { api } from './api';
import type { AwardBody, EventBody } from './forms';
import type { Announcement, EventItem, EventStatus, User } from './types';

export interface AttendanceRow {
  id: number;
  event_id: number;
  student_id: number;
  method: string | null;
  checked_in_at: string | null;
  manual_reason: string | null;
  student?: { student_number: string; name: string } | null;
  event?: { id: number; title: string; venue_name: string; starts_at: string | null } | null;
}

export interface Award {
  id: number;
  house_id: number;
  points: number;
  remarks: string;
  awarded_at: string | null;
  voided_at: string | null;
  void_reason: string | null;
  event?: { id: number; title: string } | null;
  rule?: { id: number; name: string } | null;
}

export interface PointRule {
  id: number;
  name: string;
  points: number;
  is_active: boolean;
}

export interface RosterStudent {
  id: number;
  student_number: string;
  full_name: string;
  course: string | null;
  year_level: number | null;
}

// ---- events and attendance
export const createEvent = (body: EventBody) => api<EventItem>('/events', { method: 'POST', body });
export const updateEvent = (id: number, body: Partial<EventBody>) => api<EventItem>(`/events/${id}`, { method: 'PATCH', body });
export const changeEventStatus = (id: number, status: EventStatus) =>
  api<EventItem>(`/events/${id}/status`, { method: 'PATCH', body: { status } });
export const listHouseEvents = () => api<EventItem[]>('/events?per_page=100&sort=-starts_at');
export const listEventAttendance = (eventId: number) => api<AttendanceRow[]>(`/events/${eventId}/attendance?per_page=100`);
export const recordAttendance = (eventId: number, studentId: number, reason: string) =>
  api<AttendanceRow>(`/events/${eventId}/attendance`, { method: 'POST', body: { student_id: studentId, reason } });
export const correctAttendance = (attendanceId: number, reason: string) =>
  api<void>(`/attendance/${attendanceId}`, { method: 'DELETE', body: { reason } });
export const listMyAttendance = () => api<AttendanceRow[]>('/attendance/mine?per_page=50');

// ---- points
export const listHouseAwards = (houseId: number) => api<Award[]>(`/point-awards?house_id=${houseId}&per_page=50`);
export const listPointRules = () => api<PointRule[]>('/point-rules');
export const awardPoints = (body: AwardBody) => api<Award>('/point-awards', { method: 'POST', body });
export const voidAward = (id: number, reason: string) =>
  api<Award>(`/point-awards/${id}/void`, { method: 'POST', body: { void_reason: reason } });

// ---- announcements
export const listAnnouncementsForHouse = () => api<Announcement[]>('/announcements?per_page=50');
export const saveAnnouncement = (id: number | null, body: { title: string; body: string; house_id: number }) =>
  id === null
    ? api<Announcement>('/announcements', { method: 'POST', body })
    : api<Announcement>(`/announcements/${id}`, { method: 'PATCH', body });
export const announcementAction = (id: number, action: 'publish' | 'archive') =>
  api<Announcement>(`/announcements/${id}/${action}`, { method: 'POST' });

// ---- people and reports
export const listRoster = (houseId: number, search = '') =>
  api<RosterStudent[]>(
    `/students?house_id=${houseId}&per_page=100${search.trim() ? `&search=${encodeURIComponent(search.trim())}` : ''}&sort=last_name`,
  );
export const membershipReport = () => api<unknown>('/reports/membership?per_page=1');
export const attendanceReport = () => api<unknown>('/reports/attendance');

// ---- every signed-in person
export const markAllRead = () => api<void>('/notifications/mark-all-read', { method: 'POST' });
export const saveProfileName = (fullName: string) => api<User>('/auth/profile', { method: 'PATCH', body: { full_name: fullName } });
export const changePassword = (body: { current_password: string; password: string; password_confirmation: string }) =>
  api<void>('/auth/change-password', { method: 'POST', body });
