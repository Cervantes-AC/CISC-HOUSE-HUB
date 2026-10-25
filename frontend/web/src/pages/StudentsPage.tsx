import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Home, Search, UserPlus } from "lucide-react";
import { client } from "@/api/client";
import { useAuth } from "@/features/auth/AuthContext";
import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { HouseBadge } from "@/components/ui/HouseBadge";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { Table, TableShell, Td, Th, Tr } from "@/components/ui/Table";
import { cn } from "@/lib/utils";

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

/** Mirrors StoreStudentRequest (POST /v1/students). */
const studentSchema = z.object({
  student_number: z
    .string()
    .trim()
    .min(1, "Enter the student number.")
    .max(20, "20 characters maximum."),
  first_name: z.string().trim().min(1, "Enter the first name.").max(80, "80 characters maximum."),
  middle_name: z.string().trim().max(80, "80 characters maximum.").optional(),
  last_name: z.string().trim().min(1, "Enter the last name.").max(80, "80 characters maximum."),
  course: z.string().trim().min(1, "Enter the course.").max(100, "100 characters maximum."),
  year_level: z
    .string()
    .min(1, "Enter a year level.")
    .refine((value) => /^[1-6]$/.test(value), "Year level must be between 1 and 6."),
});

type StudentFormValues = z.infer<typeof studentSchema>;

interface StudentInput {
  student_number: string;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  course: string;
  year_level: number;
}

export function StudentsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [manageStudent, setManageStudent] = useState<Student | null>(null);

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

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<StudentFormValues>({ resolver: zodResolver(studentSchema) });

  const createStudent = useMutation<unknown, Error, StudentInput>({
    mutationFn: async (values) => {
      const { error } = await client.POST("/v1/students", { body: values });

      if (error) {
        const payload = error as { message?: string; errors?: Record<string, string[]> };
        const firstFieldError = payload.errors
          ? Object.values(payload.errors).flat()[0]
          : undefined;
        throw new Error(firstFieldError ?? payload.message ?? "Could not create the student record.");
      }
    },
    onSuccess: () => {
      // The list key is ["students", page, search]; the prefix matches every page.
      queryClient.invalidateQueries({ queryKey: ["students"] });
      reset();
      setCreateOpen(false);
    },
  });

  const isAdmin = user?.role === "admin";

  function openCreateDialog() {
    createStudent.reset();
    reset();
    setCreateOpen(true);
  }

  function onSubmit(values: StudentFormValues) {
    createStudent.mutate({
      student_number: values.student_number.trim(),
      first_name: values.first_name.trim(),
      middle_name: values.middle_name?.trim() || null,
      last_name: values.last_name.trim(),
      course: values.course.trim(),
      year_level: Number(values.year_level),
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Records"
        title="Students"
        description="The student roster with course, year level and current house assignment. Only administrators can add or deactivate records."
        actions={
          isAdmin && (
            <Button onClick={openCreateDialog}>
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Add student
            </Button>
          )
        }
      />

      <div className="relative w-full max-w-sm">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Search students by name or number"
          placeholder="Search by name or number…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="h-10 w-full rounded-full border border-input bg-card pl-9 pr-3 text-sm placeholder:text-muted-foreground/70 focus-visible:border-ring"
        />
      </div>

      <DataState
        query={listQuery}
        empty={(d) => d.data.length === 0}
        emptyHint={search ? "Try a different name or student number." : "Add the first student record to get started."}
        render={(result) => (
          <div className="space-y-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
              {result.meta.total} {result.meta.total === 1 ? "student" : "students"}
            </p>

            <TableShell>
              <Table className="min-w-[720px]">
                <caption className="sr-only">
                  Student roster with student number, name, course, year level, house and status.
                </caption>
                <thead>
                  <tr>
                    <Th>Number</Th>
                    <Th>Name</Th>
                    <Th>Course</Th>
                    <Th className="text-right">Year</Th>
                    <Th>House</Th>
                    <Th>Status</Th>
                    {isAdmin && <Th className="text-right">Actions</Th>}
                  </tr>
                </thead>
                <tbody>
                  {result.data.map((student) => (
                    <Tr key={student.id}>
                      <Td className="font-mono text-xs">{student.student_number}</Td>
                      <Td className="font-medium">
                        {student.last_name}, {student.first_name}
                      </Td>
                      <Td className="text-muted-foreground">{student.course}</Td>
                      <Td className="tabular text-right">{student.year_level}</Td>
                      <Td>
                        {student.house?.house_name ? (
                          <HouseBadge name={student.house.house_name} />
                        ) : (
                          <span className="text-xs text-muted-foreground">Unassigned</span>
                        )}
                      </Td>
                      <Td>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium",
                            student.is_active
                              ? "border-emerald-600/30 bg-emerald-600/10 text-emerald-800"
                              : "border-border bg-muted text-muted-foreground",
                          )}
                        >
                          {student.is_active ? "Active" : "Inactive"}
                        </span>
                      </Td>
                      {isAdmin && (
                        <Td className="text-right">
                          <Button variant="ghost" size="sm" onClick={() => setManageStudent(student)}>
                            <Home className="h-3.5 w-3.5" aria-hidden="true" />
                            {student.house?.house_name ? "Transfer" : "Assign house"}
                          </Button>
                        </Td>
                      )}
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </TableShell>

            <Pagination
              page={page}
              lastPage={result.meta.last_page}
              total={result.meta.total}
              itemLabel="students"
              onPageChange={setPage}
            />
          </div>
        )}
      />

      {isAdmin && (
        <Dialog
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          title="Add student"
          description="New students are created active. A house assignment can be added afterwards."
          footer={
            <>
              <Button variant="secondary" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" form="create-student-form" disabled={createStudent.isPending}>
                {createStudent.isPending ? "Creating…" : "Create student"}
              </Button>
            </>
          }
        >
          <form id="create-student-form" onSubmit={handleSubmit(onSubmit)} className="space-y-3">
            <Field
              label="Student number"
              autoComplete="off"
              error={errors.student_number?.message}
              {...register("student_number")}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="First name"
                autoComplete="off"
                error={errors.first_name?.message}
                {...register("first_name")}
              />
              <Field
                label="Last name"
                autoComplete="off"
                error={errors.last_name?.message}
                {...register("last_name")}
              />
            </div>
            <Field
              label="Middle name (optional)"
              autoComplete="off"
              error={errors.middle_name?.message}
              {...register("middle_name")}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="Course"
                autoComplete="off"
                placeholder="BS Computer Science"
                error={errors.course?.message}
                {...register("course")}
              />
              <Field
                label="Year level"
                type="number"
                inputMode="numeric"
                min={1}
                max={6}
                error={errors.year_level?.message}
                {...register("year_level")}
              />
            </div>

            {createStudent.isError && (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                {createStudent.error.message}
              </p>
            )}
          </form>
        </Dialog>
      )}

      {manageStudent && (
        <AssignHouseDialog
          student={manageStudent}
          onClose={() => setManageStudent(null)}
          onDone={() => {
            queryClient.invalidateQueries({ queryKey: ["students"] });
            setManageStudent(null);
          }}
        />
      )}
    </div>
  );
}

interface HouseOption {
  id: number;
  name: string;
}

interface AssignmentRow {
  id: number;
  house_id: number;
  house_name: string | null;
  assigned_at: string | null;
  ended_at: string | null;
  reason: string | null;
  is_current: boolean;
}

/** Admin-only assign / transfer with immutable history (HouseAssignmentPolicy::assign). */
function AssignHouseDialog({
  student,
  onClose,
  onDone,
}: {
  student: Student;
  onClose: () => void;
  onDone: () => void;
}) {
  const [houseId, setHouseId] = useState<number | "">("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const housesQuery = useQuery({
    queryKey: ["houses", "options"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/houses", { params: { query: { per_page: 100 } as never } });
      return ((data as unknown as { data?: HouseOption[] })?.data) ?? [];
    },
  });

  const historyQuery = useQuery({
    queryKey: ["students", student.id, "house-assignments"],
    queryFn: async () => {
      const { data } = await client.GET("/v1/students/{student}/house-assignments", {
        params: { path: { student: student.id }, query: { per_page: 50 } as never },
      });
      return (data as unknown as { data?: AssignmentRow[] })?.data ?? [];
    },
  });

  const assign = useMutation({
    mutationFn: async () => {
      const { error: apiError } = await client.POST("/v1/house-assignments", {
        body: {
          student_id: student.id,
          house_id: Number(houseId),
          reason: reason.trim() || null,
        },
      });
      if (apiError) {
        const payload = apiError as { message?: string };
        throw new Error(payload.message ?? "The assignment could not be saved.");
      }
    },
    onSuccess: () => {
      historyQuery.refetch();
      onDone();
    },
    onError: (err: Error) => setError(err.message),
  });

  const current = historyQuery.data?.find((h) => h.is_current);

  function submit() {
    setError(null);
    if (houseId === "") return setError("Select the destination house.");
    assign.mutate();
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`House assignment — ${student.first_name} ${student.last_name}`}
      description={
        current
          ? `Currently in ${current.house_name ?? "a house"}. Assigning a new house records a transfer.`
          : "Assign this student to their first house."
      }
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="space-y-3 rounded-lg border border-border p-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-subtle">
            {current ? "Transfer to" : "Assign to"}
          </p>
          <label className="block space-y-1.5">
            <span className="block text-sm font-medium">House</span>
            <select
              value={houseId}
              onChange={(e) => setHouseId(e.target.value === "" ? "" : Number(e.target.value))}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="">Select a house…</option>
              {housesQuery.data?.map((h) => (
                <option key={h.id} value={h.id} disabled={current?.house_id === h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </label>
          <Field
            label="Reason (optional)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <Button onClick={submit} disabled={assign.isPending}>
            {assign.isPending ? "Saving…" : current ? "Confirm transfer" : "Assign house"}
          </Button>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>

        <div className="space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-subtle">
            Assignment history
          </p>
          {historyQuery.isPending && <p className="text-sm text-muted-foreground">Loading…</p>}
          {historyQuery.data && historyQuery.data.length === 0 && (
            <p className="text-sm text-muted-foreground">No assignments yet.</p>
          )}
          <ul className="space-y-2">
            {historyQuery.data?.map((row) => (
              <li key={row.id} className="flex items-start justify-between gap-3 border-t border-border/60 pt-2 text-sm">
                <span>
                  <span className="font-medium">{row.house_name ?? `House #${row.house_id}`}</span>
                  {row.reason && <span className="mt-0.5 block text-xs text-muted-foreground">{row.reason}</span>}
                </span>
                <span className="shrink-0 text-right text-xs text-muted-foreground">
                  {row.is_current ? (
                    <span className="font-medium text-emerald-800">Current</span>
                  ) : (
                    `Ended ${row.ended_at ? new Date(row.ended_at).toLocaleDateString("en-CA") : "—"}`
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Dialog>
  );
}
