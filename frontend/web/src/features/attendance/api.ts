import { useMutation, useQuery } from "@tanstack/react-query";
import { client } from "@/api/client";

/**
 * Attendance check-in reads and writes (Module 4, AC-4).
 *
 * The rotating QR token is minted server-side (QrTokenService): the display
 * half reads it, the check-in half echoes it back to /v1/attendance/verify and
 * Laravel decides freshness, geofence, eligibility and duplication. The client
 * never fabricates a token the backend would trust (master prompt §6E).
 */

/** EventController::qrToken → { event_id, token, short_code, window, expires_at, rotation_secs }. */
export interface QrToken {
  event_id: number;
  token: string;
  short_code: string;
  window: number;
  expires_at: string;
  rotation_secs: number;
}

/** AttendanceResource returned on an accepted check-in (subset the UI reads). */
export interface CheckedInAttendance {
  id: number;
  event_id: number;
  student_id: number;
  house_id: number;
  method: string;
  checked_in_at: string | null;
  house?: { id: number; name: string } | null;
}

export interface CheckInInput {
  event_id: number;
  token: string;
  latitude: number;
  longitude: number;
  gps_accuracy?: number | null;
}

/** RejectReason values (backend/app/Enums/RejectReason.php) → student-facing copy. */
const REJECT_MESSAGES: Record<string, string> = {
  invalid_qr: "That code isn't valid for this event. Rescan the venue QR and try again.",
  expired_qr: "That code just rotated. Rescan the venue QR for a fresh one.",
  outside_geofence: "You're too far from the venue to check in. Move closer and try again.",
  poor_gps_accuracy:
    "Your location isn't precise enough. Step outside for a clearer signal and retry.",
  house_not_allowed: "Your house isn't participating in this event.",
  duplicate: "You're already checked in for this event.",
  event_not_open: "Check-in for this event isn't open right now.",
  no_house_assigned:
    "You don't have an active house yet, so you can't check in. Contact an administrator.",
  no_location:
    "We couldn't read the venue's location for this event. Ask an organizer to check the setup.",
};

/**
 * Turn a check-in failure into one clear sentence. Handles the two shapes the
 * API returns for a rejected POST: the domain rejection ("Check-in rejected:
 * {reason}", 409/422) and a FormRequest validation error (422 with `errors`).
 */
export function describeCheckInError(
  status: number,
  body: { message?: string; errors?: Record<string, string[]> } | undefined,
): string {
  const raw = body?.message?.trim() ?? "";

  const rejected = raw.match(/^Check-in rejected:\s*([a-z_]+)/i);
  if (rejected) {
    const reason = rejected[1].toLowerCase();
    return REJECT_MESSAGES[reason] ?? "Check-in was rejected. Ask an organizer for help.";
  }

  if (status === 429) {
    return "Too many attempts. Wait a moment before scanning again.";
  }

  if (status === 403) {
    return raw || "This account can't check in. QR check-in is for student accounts.";
  }

  // FormRequest validation: surface the first field message if present.
  const firstField = body?.errors ? Object.values(body.errors).flat()[0] : undefined;
  if (firstField) return firstField;

  return raw || "Check-in failed. Please try again.";
}

/**
 * The rotating token for one event's venue display. Refetches a beat before
 * expiry so the shown code never goes stale while the dialog is open; the
 * backend is the single source of truth, so the client only reads it.
 */
export function useQrToken(eventId: number | null, enabled = true) {
  return useQuery({
    queryKey: ["events", eventId, "qr-token"],
    enabled: eventId !== null && enabled,
    queryFn: async (): Promise<QrToken> => {
      const { data, error } = await client.GET("/v1/events/{event}/qr-token", {
        params: { path: { event: eventId! } },
      });
      if (error) {
        throw new Error("The QR token could not be loaded. Close and reopen.");
      }
      return (data as unknown as { data: QrToken }).data;
    },
    // Refresh slightly before the window rolls over so the code stays scannable.
    refetchInterval: (query) => {
      const token = query.state.data;
      if (!token) return 10_000;
      const rotateMs = token.rotation_secs * 1000;
      return Math.max(3_000, rotateMs - 1_000);
    },
  });
}

/** Submit a scanned QR + captured location; Laravel validates and records it. */
export function useCheckIn() {
  return useMutation({
    mutationFn: async (input: CheckInInput): Promise<CheckedInAttendance> => {
      const { data, error, response } = await client.POST("/v1/attendance/verify", {
        body: input as never,
      });

      if (error || !response.ok) {
        const err = new Error(
          describeCheckInError(
            response.status,
            error as { message?: string; errors?: Record<string, string[]> },
          ),
        ) as Error & { status: number };
        err.status = response.status;
        throw err;
      }

      return (data as unknown as { data: CheckedInAttendance }).data;
    },
  });
}
