import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { client } from "@/api/client";
import { useAuth } from "@/features/auth/AuthContext";
import { DataState } from "@/components/ui/DataState";

interface Student {
  id: number;
  student_number: string;
  first_name: string;
  last_name: string;
  course: string;
  year_level: number;
  is_active: boolean;
  // Backend StudentResource returns the current house assignment as an object
  // (and omits the key entirely when the student has no house).
  house?: {
    assignment_id: number;
    house_id: number;
    house_name: string | null;
    assigned_at: string | null;
  } | null;
}

interface ListResponse {
  data: Student[];
  meta: { current_page: number; last_page: number; total: number };
}

export function StudentsPage() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");

  const listQuery = useQuery({
    queryKey: ["students", page, search],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), per_page: "25" });
      if (search) params.set("search", search);
      const { data } = await client.GET("/v1/students", {
        params: { query: Object.fromEntries(params) as Record<string, string> },
      });
      return (data as ListResponse | undefined) ?? { data: [], meta: { current_page: 1, last_page: 1, total: 0 } };
    },
  });

  const isAdmin = user?.role === "admin";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Students</h1>
        {isAdmin && (
          <button className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground">
            Add Student
          </button>
        )}
      </div>

      <input
        type="search"
        aria-label="Search students by name or number"
        placeholder="Search by name or number…"
        value={search}
        onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        className="w-full max-w-sm rounded-md border border-input bg-background px-3 py-2 text-sm"
      />

      <DataState
        query={listQuery}
        empty={(d) => d.data.length === 0}
        render={(result) => (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {result.meta.total} students
            </p>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="px-3 py-2 font-medium">Number</th>
                    <th className="px-3 py-2 font-medium">Name</th>
                    <th className="px-3 py-2 font-medium">Course</th>
                    <th className="px-3 py-2 font-medium">Year</th>
                    <th className="px-3 py-2 font-medium">House</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.map((s) => (
                    <tr key={s.id} className="border-t border-border">
                      <td className="px-3 py-2 font-mono text-xs">{s.student_number}</td>
                      <td className="px-3 py-2">{s.last_name}, {s.first_name}</td>
                      <td className="px-3 py-2">{s.course}</td>
                      <td className="px-3 py-2">{s.year_level}</td>
                      <td className="px-3 py-2">{s.house?.house_name ?? "—"}</td>
                      <td className="px-3 py-2">
                        <span className={s.is_active ? "text-green-600" : "text-muted-foreground"}>
                          {s.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {result.meta.last_page > 1 && (
              <div className="flex items-center gap-2 text-sm">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="rounded border px-2 py-1 disabled:opacity-50"
                >
                  Prev
                </button>
                <span>Page {result.meta.current_page} of {result.meta.last_page}</span>
                <button
                  disabled={page >= result.meta.last_page}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded border px-2 py-1 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}
      />
    </div>
  );
}
