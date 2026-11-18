/**
 * Session-expiry signal shared between the API client and the auth provider.
 *
 * The client cannot call React state, and the provider must react to any
 * request that comes back 401 — a session can expire while a page is open.
 * Dispatching one window event keeps the two decoupled: the client reports,
 * the provider clears the session, and the route guard redirects to sign-in.
 */
export const SESSION_EXPIRED_EVENT = "cisc:session-expired";
