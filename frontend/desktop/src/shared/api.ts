export type ApiConnectionStatus =
  | { status: "checking" }
  | { status: "connected"; checkedAt: string }
  | { status: "disconnected"; checkedAt: string; message: string };
