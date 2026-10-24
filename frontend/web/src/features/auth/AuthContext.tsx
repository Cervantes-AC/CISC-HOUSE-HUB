import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
} from "react";
import { client, resetCsrf } from "@/api/client";

/**
 * Auth state provided via React context.
 *
 * Laravel is the real authorization boundary — this context mirrors the
 * server-side role so the frontend can conditionally render navigation,
 * route visibility, and action buttons (UX only).
 */

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: "admin" | "house_officer" | "faculty" | "student";
  officer_house_id: number | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  // On mount, check for an existing session (page refresh, tab restore).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await client.GET("/v1/auth/me");
        const body = data as { data?: AuthUser } | undefined;
        if (!cancelled && body?.data) {
          setUser(body.data);
        }
      } catch {
        // 401 = not authenticated, expected for guests.
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { data, error, response } = await client.POST("/v1/auth/login", {
      body: { email, password },
    });
    if (response.status === 401) {
      const msg = (data as { message?: string } | undefined)?.message ?? "Invalid credentials.";
      throw new Error(msg);
    }
    if (error) {
      throw new Error("Login failed");
    }
    const body = data as { data?: AuthUser } | undefined;
    if (body?.data) {
      setUser(body.data);
    }
  }, []);

  const logout = useCallback(async () => {
    await client.POST("/v1/auth/logout", {});
    setUser(null);
    resetCsrf();
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
}
