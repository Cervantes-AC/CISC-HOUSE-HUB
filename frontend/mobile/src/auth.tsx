import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { api, ApiError, setAuthToken, setUnauthorizedHandler } from './api';
import { clearToken, getDeviceName, loadToken, saveToken } from './storage';
import { isMobileRole } from './types';
import type { TokenResponse, User } from './types';

const MOBILE_ONLY_MESSAGE = 'Only students and house officers can use the mobile app.';

interface AuthState {
  user: User | null;
  loading: boolean;
  /** Set when a saved session could not be checked (no network, server down). */
  restoreError: string | null;
  retryRestore: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const retryRestore = useCallback(() => {
    setRestoreError(null);
    setLoading(true);
    setAttempt((n) => n + 1);
  }, []);

  // Forget the session on this phone (does not contact the server).
  const dropSession = useCallback(async () => {
    setAuthToken(null);
    try {
      await clearToken();
    } catch {
      // nothing to clear
    }
    setUser(null);
  }, []);

  // A 401 on any request means the token expired or the account was deactivated.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      void dropSession();
    });
    return () => setUnauthorizedHandler(null);
  }, [dropSession]);

  // On launch, restore the saved token and confirm it is still valid.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const saved = await loadToken();
        if (!saved) return;
        setAuthToken(saved);
        const me = await api<User>('/auth/me');
        if (!isMobileRole(me.role)) {
          // A saved token for a role that may not use mobile: forget it.
          await dropSession();
          return;
        }
        if (!cancelled) setUser(me);
      } catch (error) {
        setAuthToken(null);
        // The server refused this token outright (the role is not allowed on mobile).
        if (error instanceof ApiError && error.status === 403) {
          await clearToken().catch(() => undefined);
        } else if (!(error instanceof ApiError && error.status === 401) && !cancelled) {
          // The token may still be good: keep it and offer a retry, not a new sign-in.
          setRestoreError(error instanceof Error ? error.message : 'Could not restore your session.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [dropSession, attempt]);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await api<TokenResponse>('/auth/token', {
      method: 'POST',
      body: { email: email.trim(), password, device_name: await getDeviceName() },
    });
    // The server already refuses these roles; this covers an out-of-date server.
    if (!isMobileRole(result.user.role)) {
      setAuthToken(result.token);
      await api('/auth/token', { method: 'DELETE' }).catch(() => undefined);
      setAuthToken(null);
      throw new Error(MOBILE_ONLY_MESSAGE);
    }
    await saveToken(result.token);
    setAuthToken(result.token);
    setUser(result.user);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api('/auth/token', { method: 'DELETE' }); // revoke this device's token
    } catch {
      // offline or already revoked: still sign out locally
    }
    await dropSession();
  }, [dropSession]);

  const refreshUser = useCallback(async () => {
    setUser(await api<User>('/auth/me'));
  }, []);

  const value = useMemo(
    () => ({ user, loading, restoreError, retryRestore, signIn, signOut, refreshUser }),
    [user, loading, restoreError, retryRestore, signIn, signOut, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>.');
  return ctx;
}