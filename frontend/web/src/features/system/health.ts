import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";

export interface HealthResponse {
  data: {
    application: string;
    environment: string;
    php_version: string;
    database: "connected" | "disconnected";
    time: string;
    timezone: string;
  };
}

/**
 * Backend connectivity probe used by the Phase 1 foundation checklist.
 * Hits GET /api/v1/health on the Laravel API.
 */
export function useHealthQuery() {
  return useQuery({
    queryKey: ["system", "health"],
    queryFn: () => api.get<HealthResponse>("/api/v1/health"),
    retry: false,
    staleTime: 30_000,
  });
}
