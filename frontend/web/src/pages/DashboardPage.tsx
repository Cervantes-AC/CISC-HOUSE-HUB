import { useQuery } from "@tanstack/react-query";
import { client } from "@/api/client";
import { useAuth } from "@/features/auth/AuthContext";
import { roleLabel } from "@/lib/roles";
import { DataState } from "@/components/ui/DataState";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export function DashboardPage() {
  const { user } = useAuth();

  const rankingsQuery = useQuery({
    queryKey: ["rankings"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/rankings");
      const body = data as { data?: unknown[] } | undefined;
      return body?.data ?? [];
    },
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Welcome, {user?.full_name ?? "there"}
          {user ? ` · ${roleLabel(user.role)}` : null}
        </p>
      </div>

      {/* House Standings Chart */}
      <section className="rounded-lg border border-border bg-card p-4">
        <h2 className="mb-4 text-lg font-medium">House Rankings</h2>
        <DataState
          query={rankingsQuery}
          empty={(d) => d.length === 0}
          render={(rankings) => {
            // RankingController rows: {rank, house_id, name, total_points}.
            const chartData = (rankings as Array<{
              name: string;
              total_points: number;
              rank: number;
            }>).map((r) => ({
              name: r.name,
              points: r.total_points,
            }));
            return (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip />
                    <Bar
                      dataKey="points"
                      fill="var(--color-primary)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            );
          }}
        />
      </section>

      {/* Quick summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SummaryCard title="Role" value={user ? roleLabel(user.role) : "Guest"} />
        <SummaryCard
          title="Account status"
          value={user?.is_active ? "Active" : "Pending activation"}
        />
        <SummaryCard title="Timezone" value="Asia/Manila (display)" />
      </div>
    </div>
  );
}

function SummaryCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">{title}</p>
      <p className="mt-1 text-lg font-medium">{value}</p>
    </div>
  );
}
