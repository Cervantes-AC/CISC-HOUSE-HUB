export type ApiConnectionStatus =
  | { status: "checking" }
  | { status: "connected"; checkedAt: string }
  | { status: "disconnected"; checkedAt: string; message: string };

export interface DesktopUser {
  id: number;
  full_name: string;
  email: string;
  role: "admin";
  is_active: true;
}

export type DesktopAuthStatus =
  | {
      status: "authenticated";
      user: DesktopUser;
      persistence: "secure" | "memory-only";
      message?: string;
    }
  | { status: "unauthenticated"; message?: string }
  | { status: "unavailable"; message: string };

export type DesktopLoginResult =
  | Extract<DesktopAuthStatus, { status: "authenticated" }>
  | {
      status: "error";
      message: string;
      errors?: Partial<Record<"email" | "password", string>>;
    };
