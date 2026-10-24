import { useQuery } from "@tanstack/react-query";
import { client } from "@/api/client";
import { DataState } from "@/components/ui/DataState";

interface RankingRow {
  rank: number;
  house_id: number;
  // RankingController emits `name` (not house_name).
  name: string;
  total_points: number;
}

export function RankingsPage() {
  const query = useQuery({
    queryKey: ["rankings"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/rankings");
      const body = data as unknown as { data?: RankingRow[] };
      return body?.data ?? [];
    },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">House Rankings</h1>
      <DataState
        query={query}
        empty={(d) => d.length === 0}
        render={(rankings) => (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left">
                <tr>
                  <th className="px-3 py-2 font-medium">Rank</th>
                  <th className="px-3 py-2 font-medium">House</th>
                  <th className="px-3 py-2 font-medium">Total Points</th>
                </tr>
              </thead>
              <tbody>
                {rankings.map((r) => (
                  <tr key={r.house_id} className="border-t border-border">
                    <td className="px-3 py-2 font-mono">{r.rank}</td>
                    <td className="px-3 py-2">{r.name}</td>
                    <td className="px-3 py-2 font-medium">{r.total_points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      />
    </div>
  );
}
