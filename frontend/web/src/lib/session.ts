/**
 * Session-expiry signal shared between the API client and the auth provider.
 *
 * The client cannot call React state, and the provider must react to any
 * request that comes back 401 — a session can expire while a page is open.
 * Dispatching one window event keeps the two decoupled: the client reports,
 * the provider clears the session, and the route guard redirects to sign-in.
 */
export const SESSION_EXPIRED_EVENT = "cisc:session-expired";

const EXPIRED_NOTICE_KEY = "cisc:session-expired-notice";

/** Remember that the sign-in screen should explain why the user landed on it. */
export function markSessionExpired(): void {
  try {
    sessionStorage.setItem(EXPIRED_NOTICE_KEY, "1");
  } catch {
    // Storage can be unavailable (private mode); the redirect still works.
  }
}

/** Read-and-clear, so the notice shows once and not on every later visit. */
export function consumeSessionExpiredNotice(): boolean {
  try {
    const present = sessionStorage.getItem(EXPIRED_NOTICE_KEY) === "1";
    sessionStorage.removeItem(EXPIRED_NOTICE_KEY);
    return present;
  } catch {
    return false;
  }
}
