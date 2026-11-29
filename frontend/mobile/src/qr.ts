/**
 * A venue QR code is one of:
 *   chub:v1:<eventId>:<token>                         (house officer's phone)
 *   http(s)://<web app>/check-in?event=<id>&token=<t> (web app venue QR, see
 *   QrDialog in frontend/web/src/pages/EventsPage.tsx)
 */
export interface CheckinCode {
  eventId: number;
  token: string;
}

const PATTERN = /^chub:v1:(\d{1,10}):([0-9a-fA-F]{8,64})$/;
// The host is not checked: only the event id and token are used, and the server judges the token.
const WEB_LINK = /^https?:\/\/[^\s?#]+\/check-in\?event=(\d{1,10})&token=([0-9a-fA-F]{8,64})$/;

/** Returns the event id and token, or null if this is not a House Hub check-in code. */
export function parseCheckinQr(value: string): CheckinCode | null {
  const text = value.trim();
  const match = PATTERN.exec(text) ?? WEB_LINK.exec(text);
  if (!match) return null;
  return { eventId: Number(match[1]), token: match[2] };
}

/**
 * The six-digit code shown under the QR at the event, typed when the camera
 * cannot be used. Spaces and dashes are ignored ("483 920" works).
 */
export function parseShortCode(value: string): string | null {
  const digits = value.replace(/[\s-]/g, '');
  return /^\d{6}$/.test(digits) ? digits : null;
}

/** The text the officer's QR code encodes. The exact inverse of parseCheckinQr. */
export function formatCheckinQr(eventId: number, token: string): string {
  return `chub:v1:${eventId}:${token}`;
}

/** "483920" -> "483 920", easier to read aloud and type. */
export function formatShortCode(code: string): string {
  return code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
}