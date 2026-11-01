import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { api, setAuthToken, setUnauthorizedHandler } from './api';
import { clearToken, getDeviceName, loadToken, saveToken } from './storage';
import type { TokenResponse, User } from './types';

interface AuthState {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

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
        if (!cancelled) setUser(me);
      } catch {
        setAuthToken(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await api<TokenResponse>('/auth/token', {
      method: 'POST',
      body: { email: email.trim(), password, device_name: await getDeviceName() },
    });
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
    () => ({ user, loading, signIn, signOut, refreshUser }),
    [user, loading, signIn, signOut, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>.');
  return ctx;
}