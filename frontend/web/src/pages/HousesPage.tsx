import { useQuery } from "@tanstack/react-query";
import { client } from "@/api/client";
import { DataState } from "@/components/ui/DataState";

interface House {
  id: number;
  name: string;
  description: string | null;
  // Backend HouseResource exposes the brand color as `color_hex`.
  color_hex: string | null;
  motto: string | null;
  members_count?: number;
}

interface ListResult {
  data: House[];
  meta: { current_page: number; last_page: number; total: number };
}

export function HousesPage() {
  const query = useQuery({
    queryKey: ["houses"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/houses");
      return ((data as unknown as ListResult) ?? { data: [], meta: { current_page: 1, last_page: 1, total: 0 } });
    },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Houses</h1>
      <DataState
        query={query}
        empty={(d) => d.data.length === 0}
        render={(result) => (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.data.map((house) => (
              <div key={house.id} className="rounded-lg border border-border bg-card p-4">
                <div className="flex items-center gap-2">
                  <div
                    className="h-4 w-4 rounded-full"
                    style={{ backgroundColor: house.color_hex ?? "var(--color-primary)" }}
                  />
                  <h3 className="font-medium">{house.name}</h3>
                </div>
                {house.description && (
                  <p className="mt-2 text-sm text-muted-foreground">{house.description}</p>
                )}
                {house.members_count !== undefined && (
                  <p className="mt-2 text-xs text-muted-foreground">{house.members_count} members</p>
                )}
              </div>
            ))}
          </div>
        )}
      />
    </div>
  );
}
