import { api, ApiError } from './api';
import { LocationError } from './errors';
import type { CheckinCode } from './qr';

export interface Attendance {
  id: number;
  event_id: number;
  checked_in_at: string | null;
  distance_m: number | string | null;
  gps_accuracy_m: number | string | null;
  method: string | null;
}

export interface CheckinPosition {
  latitude: number;
  longitude: number;
  accuracy: number | null;
}

/** POST /attendance/verify: the server alone decides whether the check-in is valid. */
export function submitCheckIn(code: CheckinCode, position: CheckinPosition): Promise<Attendance> {
  return api<Attendance>('/attendance/verify', {
    method: 'POST',
    body: {
      event_id: code.eventId,
      token: code.token,
      latitude: position.latitude,
      longitude: position.longitude,
      gps_accuracy: position.accuracy === null ? null : Math.min(position.accuracy, 1000),
    },
  });
}

export interface FailureInfo {
  title: string;
  message: string;
  canRetry: boolean;
  openSettings?: boolean;
  detail?: string;
  tone: 'error' | 'info';
}

type Reason =
  | 'invalid_qr'
  | 'expired_qr'
  | 'outside_geofence'
  | 'poor_gps_accuracy'
  | 'house_not_allowed'
  | 'duplicate'
  | 'event_not_open'
  | 'no_house_assigned'
  | 'no_location';

const REASONS: Record<Reason, FailureInfo> = {
  invalid_qr: {
    title: 'Code not recognised',
    message: 'This code is not valid for this event. Use the code that is on screen now.',
    canRetry: true,
    tone: 'error',
  },
  expired_qr: {
    title: 'Code expired',
    message: 'This code has expired. Use the code that is showing now.',
    canRetry: true,
    tone: 'error',
  },
  outside_geofence: {
    title: 'Too far from the venue',
    message: 'You are not close enough to the venue. Move closer and try again.',
    canRetry: true,
    tone: 'error',
  },
  poor_gps_accuracy: {
    title: 'GPS not accurate enough',
    message:
      'Your location signal is too weak. Move near a window or outside, wait a few seconds, then try again.',
    canRetry: true,
    tone: 'error',
  },
  house_not_allowed: {
    title: 'Your house is not taking part',
    message: 'This event is not open to your house.',
    canRetry: false,
    tone: 'error',
  },
  duplicate: {
    title: 'Already checked in',
    message: 'You are already checked in for this event. Nothing more to do.',
    canRetry: false,
    tone: 'info',
  },
  event_not_open: {
    title: 'Check-in is not open',
    message: 'Check-in is not open for this event right now.',
    canRetry: true,
    tone: 'error',
  },
  no_house_assigned: {
    title: 'No house yet',
    message: 'You have not been assigned to a house. Please contact an administrator.',
    canRetry: false,
    tone: 'error',
  },
  no_location: {
    title: 'Location needed',
    message: 'We could not read your location. Turn on location and try again.',
    canRetry: true,
    tone: 'error',
  },
};

/** Turns any failure into plain language the student can act on. */
export function explainFailure(error: unknown): FailureInfo {
  if (error instanceof LocationError) {
    if (error.kind === 'denied') {
      return {
        title: 'Location permission needed',
        message:
          'Check-in confirms you are at the venue, so the app needs your location. Allow it in Settings, then try again.',
        canRetry: true,
        openSettings: true,
        tone: 'error',
      };
    }
    if (error.kind === 'timeout') {
      return {
        title: 'Location took too long',
        message: 'Move near a window or outside, wait a few seconds, then try again.',
        canRetry: true,
        tone: 'error',
      };
    }
    if (error.kind === 'disabled') {
      return {
        title: 'Location is turned off',
        message: "Turn Location on in your phone's quick settings, then try again.",
        canRetry: true,
        tone: 'error',
      };
    }
    return REASONS.no_location;
  }

  if (error instanceof ApiError) {
    const match = /Check-in rejected: ([a-z_]+)/.exec(error.message);
    const reason = match?.[1] as Reason | undefined;
    if (reason && reason in REASONS) return REASONS[reason];

    if (error.status === 0) {
      return { title: 'No connection', message: error.message, canRetry: true, tone: 'error' };
    }
    // Success status but an unreadable reply: the check-in may well have been saved.
    if (error.status >= 200 && error.status < 300) {
      return {
        title: 'Check-in not confirmed',
        message:
          'The reply arrived incomplete, so your check-in may have gone through. Try again: if you are already checked in, the app will say so.',
        canRetry: true,
        tone: 'info',
      };
    }
    if (error.status === 403) {
      return {
        title: 'Students only',
        message: 'Only student accounts can check in.',
        canRetry: false,
        tone: 'error',
      };
    }
    if (error.status === 429) {
      return {
        title: 'Too many attempts',
        message: 'Please wait a minute and try again.',
        canRetry: true,
        tone: 'error',
      };
    }
    if (error.status === 422 && /no active house/i.test(error.message)) return REASONS.no_house_assigned;
    // 400 is a badly formed code; servers released earlier answer 422.
    if (error.status === 400 || error.status === 422) return REASONS.invalid_qr;
  }

  return {
    title: 'Something went wrong',
    message: 'We could not complete your check-in. Please try again.',
    canRetry: true,
    tone: 'error',
  };
}