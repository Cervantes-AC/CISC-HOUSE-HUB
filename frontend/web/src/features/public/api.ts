import { useQuery } from "@tanstack/react-query";
import { client } from "@/api/client";
import type { PublicHouse, RankingRow } from "@/lib/api-types";

/**
 * Guest-facing reads (approved public scope: houses + standings). Kept
 * separate from authenticated queries so cache keys stay unambiguous.
 */

export function usePublicHouses() {
  return useQuery({
    queryKey: ["public", "houses"],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<PublicHouse[]> => {
      const { data, error, response } = await client.GET("/v1/public/houses");

      if (error || !response.ok) {
        throw new Error("Houses could not be loaded.");
      }

      return (data as { data?: PublicHouse[] } | undefined)?.data ?? [];
    },
  });
}

export function usePublicRankings() {
  return useQuery({
    queryKey: ["public", "rankings"],
    staleTime: 60_000,
    queryFn: async (): Promise<RankingRow[]> => {
      const { data, error, response } = await client.GET("/v1/public/rankings");

      if (error || !response.ok) {
        throw new Error("Standings could not be loaded.");
      }

      return (data as { data?: RankingRow[] } | undefined)?.data ?? [];
    },
  });
}
