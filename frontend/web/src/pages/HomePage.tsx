import { RefreshCw } from "lucide-react";
import { useHealthQuery } from "../features/system/health";
import { cn } from "../lib/utils";

/** The three official CISC houses. Names are fixed; colors match house branding. */
const HOUSES = [
  { name: "Java", accentClass: "bg-house-java" },
  { name: "Python", accentClass: "bg-house-python" },
  { name: "Perl", accentClass: "bg-house-perl" },
] as const;

export function HomePage() {
  const health = useHealthQuery();

  return (
    <div className="space-y-8">
      <section className="space-y-2">
        <h1 className="text-[2rem] font-medium leading-[1.06] tracking-[-0.03em] sm:text-[2.55rem]">
          Welcome to CISC House Hub
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Centralized management for college houses, students, events, attendance, points, rankings,
          announcements and reports. The foundation is up and running — module screens arrive in the
          next phases.
        </p>
      </section>

      <section aria-label="Official houses" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {HOUSES.map((house) => (
          <div
            key={house.name}
            className="overflow-hidden rounded-panel border border-border bg-card shadow-elev-1"
          >
            <div className={cn("h-1 w-full", house.accentClass)} />
            <div className="p-4">
              <h2 className="text-[1.15rem] font-medium tracking-[-0.02em]">{house.name} House</h2>
              <p className="mt-1 text-sm text-muted-foreground">Official CISC house</p>
            </div>
          </div>
        ))}
      </section>

      <section
        aria-label="Backend connection"
        className="rounded-panel border border-border bg-surface-2/35 p-4"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-[0.95rem] font-medium tracking-[-0.01em]">Laravel API connection</h2>
          <button
            type="button"
            onClick={() => health.refetch()}
            disabled={health.isFetching}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-2 px-3.5 py-1.5 text-sm hover:border-primary/45 hover:bg-accent disabled:opacity-50"
          >
            <RefreshCw className={cn("h-4 w-4", health.isFetching && "animate-spin")} />
            Check again
          </button>
        </div>

        <div className="mt-3 text-sm">
          {health.isPending && <p className="text-muted-foreground">Checking /api/v1/health…</p>}

          {health.isError && (
            <div role="alert" className="space-y-1">
              <p className="font-medium text-destructive">
                Backend unreachable ({health.error.message})
              </p>
              <p className="text-muted-foreground">
                Start the API with <code>php artisan serve</code> in <code>backend/</code> and make
                sure PostgreSQL <code>cisc_house_hub</code> is running.
              </p>
            </div>
          )}

          {health.isSuccess && (
            <ul className="space-y-1">
              <li>
                Status:{" "}
                <span className="font-medium text-primary">
                  {health.data.data.database === "connected"
                    ? "API + database connected"
                    : "API reachable, database NOT connected"}
                </span>
              </li>
              <li className="text-muted-foreground">
                Environment: {health.data.data.environment} · PHP {health.data.data.php_version}
              </li>
              <li className="text-muted-foreground">
                Server time:{" "}
                {new Intl.DateTimeFormat("en-PH", {
                  dateStyle: "medium",
                  timeStyle: "medium",
                  timeZone: health.data.data.timezone || "Asia/Manila",
                }).format(new Date(health.data.data.time))}
              </li>
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
