import { API_URL } from './config';

export class ApiError extends Error {
  status: number; // 0 = the request never reached the server
  body: unknown;

  constructor(status: number, message: string, body: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

/** Called when the server says the saved token is no longer valid. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
}

const READ_ATTEMPTS = 3;

export async function api<T>(path: string, options: RequestOptions = {}, attempt = 1): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(`${API_URL}/api/v1${path}`, {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Client-Platform': 'mobile',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });

    const text = await response.text();
    let json: { data?: unknown; message?: unknown } | null = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }

    if (!response.ok) {
      if (response.status === 401 && authToken) onUnauthorized?.();
      const message =
        json && typeof json.message === 'string' && json.message !== ''
          ? json.message
          : `Request failed (${response.status}).`;
      throw new ApiError(response.status, message, json);
    }

    // A success reply that is not whole JSON was cut off on the way (seen on the Android emulator).
    if (json === null && response.status !== 204) {
      // Only reads are repeated: the server may already have saved a write.
      const isRead = (options.method ?? 'GET') === 'GET';
      if (isRead && attempt < READ_ATTEMPTS) return api<T>(path, options, attempt + 1);
      throw new ApiError(
        response.status,
        isRead
          ? 'The server reply arrived incomplete. Please try again.'
          : 'The server reply arrived incomplete, so this could not be confirmed. Check before trying again.',
      );
    }

    return (json && 'data' in json ? json.data : json) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError(0, 'The server took too long to respond.');
    }
    throw new ApiError(0, 'Cannot reach the server. Check your Wi-Fi and the API address.');
  } finally {
    clearTimeout(timer);
  }
}