import { createContext, useContext } from "react";
import type { Role } from "@/lib/roles";

/**
 * Auth state shared by the provider and every consumer.
 *
 * Authentication is cookie-based (Sanctum SPA): no token is stored in
 * JavaScript. Laravel is the real authorization boundary — this context mirrors
 * the server-side role so the UI can conditionally render navigation,
 * routes and actions (UX only).
 *
 * The provider component lives in `AuthProvider.tsx`; this module exports no
 * components so Fast Refresh keeps working when the provider changes.
 */

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  role: Role;
  officer_house_id: number | null;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string | null;
}

export interface RegisterInput {
  full_name: string;
  email: string;
  password: string;
  password_confirmation: string;
}

export interface ResetPasswordInput {
  email: string;
  token: string;
  password: string;
  password_confirmation: string;
}

export interface ChangePasswordInput {
  current_password: string;
  password: string;
  password_confirmation: string;
}

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  /** True after a deliberate sign-out, until someone signs in again. */
  signedOut?: boolean;
  /** Save the signed-in person's own name. */
  updateProfile: (fullName: string) => Promise<AuthUser>;
  /** Change the password; other devices are signed out by the server. */
  changePassword: (input: ChangePasswordInput) => Promise<string>;
  register: (input: RegisterInput) => Promise<string>;
  requestPasswordReset: (email: string) => Promise<string>;
  resetPassword: (input: ResetPasswordInput) => Promise<string>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");

  return ctx;
}
