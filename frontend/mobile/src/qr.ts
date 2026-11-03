/**
 * What the venue QR code contains:  chub:v1:<eventId>:<token>
 * Keep in sync with frontend/web/src/lib/checkin-qr.ts.
 */
export interface CheckinCode {
  eventId: number;
  token: string;
}

const PATTERN = /^chub:v1:(\d{1,10}):([0-9a-fA-F]{8,64})$/;

/** Returns the event id and token, or null if this is not a House Hub check-in code. */
export function parseCheckinQr(value: string): CheckinCode | null {
  const match = PATTERN.exec(value.trim());
  if (!match) return null;
  return { eventId: Number(match[1]), token: match[2] };
}