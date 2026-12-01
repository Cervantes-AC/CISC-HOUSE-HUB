/**
 * What a venue QR code can say. Two forms exist:
 *   chub:v1:<eventId>:<token>                 (an officer's phone)
 *   https://<web app>/check-in?event=<id>&token=<t>   (the web app's venue QR)
 * The host of a link is not checked: only the event and token are used, and the
 * server decides whether the token is good.
 */
export interface ScannedCode {
  eventId: number | null;
  token: string;
}

const TOKEN = /^[0-9a-f]{8,64}$/i;

export function parseCheckinCode(raw: string): ScannedCode | null {
  const text = raw.trim();

  const app = /^chub:v1:(\d{1,10}):([0-9a-f]{8,64})$/i.exec(text);
  if (app) return { eventId: Number(app[1]), token: app[2].toLowerCase() };

  try {
    const url = new URL(text);
    const token = url.searchParams.get("token") ?? "";
    if (!TOKEN.test(token)) return null;
    const event = Number(url.searchParams.get("event"));
    return { eventId: Number.isInteger(event) && event > 0 ? event : null, token: token.toLowerCase() };
  } catch {
    return null;
  }
}
