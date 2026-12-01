import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { client, resetCsrf } from "@/api/client";
import { SESSION_EXPIRED_EVENT, markSessionExpired } from "@/lib/session";
import {
  AuthContext,
  type AuthUser,
  type ChangePasswordInput,
  type RegisterInput,
  type ResetPasswordInput,
} from "@/features/auth/AuthContext";

interface Envelope {
  data?: AuthUser;
  message?: string;
}

/** Pull a human-readable message out of an openapi-fetch error response. */
function messageFrom(body: unknown, fallback: string): string {
  const message = (body as { message?: string } | undefined)?.message;

  return typeof message === "string" && message.length > 0 ? message : fallback;
}

/** The first field error if there is one, otherwise the general message. */
function firstProblem(body: unknown, fallback: string): string {
  const errors = (body as { errors?: Record<string, string[]> } | undefined)?.errors;
  const first = errors ? Object.values(errors).flat()[0] : undefined;

  return first ?? messageFrom(body, fallback);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const queryClient = useQueryClient();

  // On mount, restore the session (page refresh, tab restore). A 401 simply
  // means "guest", which is the normal state on public pages.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const { data } = await client.GET("/v1/auth/me");
        const body = data as Envelope | undefined;
        if (!cancelled && body?.data) {
          setUser(body.data);
        }
      } catch {
        // No restored session (401) — the normal state for public pages.
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const { data, error, response } = await client.POST("/v1/auth/login", {
        body: { email, password },
      });

      if (response.status === 429) {
        throw new Error("Too many sign-in attempts. Wait a minute and try again.");
      }

      if (error || !response.ok) {
        throw new Error(messageFrom(error ?? data, "Sign-in failed. Please try again."));
      }

      const body = data as Envelope | undefined;
      if (!body?.data) {
        throw new Error("Sign-in failed. Please try again.");
      }

      // Drop any cached data from a previous session before showing this one.
      queryClient.clear();
      setSignedOut(false);
      setUser(body.data);

      return body.data;
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await client.POST("/v1/auth/logout", {});
    } finally {
      setSignedOut(true);
      setUser(null);
      queryClient.clear();
      resetCsrf();
    }
  }, [queryClient]);

  // A request that comes back 401 means the session is gone: drop the user and
  // every cached response, which sends the route guard to /login.
  useEffect(() => {
    function onExpired() {
      markSessionExpired();
      setUser(null);
      queryClient.clear();
      resetCsrf();
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);

    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [queryClient]);

  const updateProfile = useCallback(async (fullName: string) => {
    const { data, error, response } = await client.PATCH("/v1/auth/profile", {
      body: { full_name: fullName },
    });

    if (error || !response.ok) {
      throw new Error(firstProblem(error ?? data, "Your name could not be saved. Try again."));
    }

    const body = data as Envelope | undefined;
    if (!body?.data) throw new Error("Your name could not be saved. Try again.");

    setUser((current) => (current ? { ...current, ...body.data } : body.data ?? null));

    return body.data;
  }, []);

  const changePassword = useCallback(async (input: ChangePasswordInput) => {
    const { data, error, response } = await client.POST("/v1/auth/change-password", {
      body: input,
    });

    if (response.status === 429) {
      throw new Error("Too many attempts. Wait a minute and try again.");
    }

    if (error || !response.ok) {
      throw new Error(firstProblem(error ?? data, "The password could not be changed. Try again."));
    }

    const body = data as { message?: string } | undefined;

    return body?.message ?? "Your password has been changed.";
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const { data, error, response } = await client.POST("/v1/auth/register", {
      body: input,
    });

    if (error || !response.ok) {
      throw new Error(messageFrom(error ?? data, "Registration failed. Please try again."));
    }

    const body = data as { message?: string } | undefined;

    return body?.message ?? "Registration received. An administrator must activate your account.";
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    const { data, error, response } = await client.POST("/v1/auth/forgot-password", {
      body: { email },
    });

    if (response.status === 429) {
      throw new Error("Too many reset requests. Wait a minute and try again.");
    }

    if (error || !response.ok) {
      throw new Error(messageFrom(error ?? data, "Could not send the reset link. Try again."));
    }

    const body = data as { message?: string } | undefined;

    return (
      body?.message ??
      "If an account matches that email address, a password reset link has been sent."
    );
  }, []);

  const resetPassword = useCallback(async (input: ResetPasswordInput) => {
    const { data, error, response } = await client.POST("/v1/auth/reset-password", {
      body: input,
    });

    if (error || !response.ok) {
      throw new Error(
        messageFrom(error ?? data, "This password reset link is invalid or has expired."),
      );
    }

    const body = data as { message?: string } | undefined;

    return body?.message ?? "Your password has been reset. You can now sign in.";
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signedOut,
        login,
        logout,
        updateProfile,
        changePassword,
        register,
        requestPasswordReset,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
