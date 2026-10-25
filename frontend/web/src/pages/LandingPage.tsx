import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  Home,
  Megaphone,
  ShieldCheck,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import { usePublicHouses, usePublicRankings } from "@/features/public/api";
import { houseBrand, SYSTEM_BRANDING } from "@/lib/branding";
import type { PublicHouse } from "@/lib/api-types";

const FEATURES: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Users,
    title: "Student records",
    body: "Searchable student profiles with course, year level and status maintained by administrators.",
  },
  {
    icon: Home,
    title: "House assignments",
    body: "One active assignment per student, with transfers that close the previous record and keep its history.",
  },
  {
    icon: CalendarDays,
    title: "Event management",
    body: "Draft, schedule, run and complete house events with venue and participating-house details.",
  },
  {
    icon: ClipboardCheck,
    title: "Attendance tracking",
    body: "Manual records and server-validated QR check-ins, with duplicate and expired-token protection.",
  },
  {
    icon: Trophy,
    title: "Points and standings",
    body: "An auditable point ledger — awards and reversals only, so rankings can always be recomputed.",
  },
  {
    icon: Megaphone,
    title: "Announcements",
    body: "Publish to everyone or to a single house, with draft, publish and archive states.",
  },
  {
    icon: BarChart3,
    title: "Reports",
    body: "Membership and attendance summaries built from the same records the system stores.",
  },
  {
    icon: ShieldCheck,
    title: "Audit trail",
    body: "Administrative changes are recorded with actor, action, target and timestamp.",
  },
];

const STEPS = [
  {
    title: "Sign in with an approved account",
    body: "Accounts are activated by an administrator. Students register and wait for approval.",
  },
  {
    title: "Record students and house membership",
    body: "Administrators keep the roster current; transfers preserve the previous assignment.",
  },
  {
    title: "Run events and take attendance",
    body: "Officers publish events and record attendance manually or through the QR check-in flow.",
  },
  {
    title: "Award points and review standings",
    body: "Points enter an auditable ledger; standings and reports are calculated from it.",
  },
];

export function LandingPage() {
  const housesQuery = usePublicHouses();
  const rankingsQuery = usePublicRankings();

  return (
    <>
      {/* ── Hero ───────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,var(--color-accent),transparent_55%)]"
        />
        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-16 lg:grid-cols-2 lg:py-24">
          <div className="space-y-6">
            <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Secure, role-based house management
            </p>
            <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
              Every house. Every event.
              <span className="block text-primary">One reliable record.</span>
            </h1>
            <p className="max-w-xl text-base text-muted-foreground">
              {SYSTEM_BRANDING.name} brings student records, house assignments, events,
              attendance, points and standings together in one auditable system for the
              CISC college houses — Java, Python and Perl.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/login"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90"
              >
                Sign in
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="#houses"
                className="inline-flex h-11 items-center rounded-lg border border-border bg-card px-5 text-sm font-medium text-foreground hover:bg-accent"
              >
                Explore the houses
              </a>
            </div>
            <p className="text-xs text-muted-foreground">
              New accounts are reviewed by an administrator before first sign-in.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 lg:gap-4" aria-label="The three CISC houses">
            {(["java", "python", "perl"] as const).map((slug) => {
              const brand = houseBrand(slug);
              if (!brand) return null;

              return (
                <div
                  key={slug}
                  className="rounded-xl border border-border bg-card p-4 text-center shadow-sm"
                >
                  <img
                    src={brand.crest}
                    alt={brand.crestAlt}
                    className="mx-auto h-20 w-20 rounded-lg object-contain"
                    loading="eager"
                    width={80}
                    height={80}
                  />
                  <p className="mt-3 text-sm font-semibold">{brand.name} House</p>
                  <p className="mt-1 text-xs text-muted-foreground">Official CISC house</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── About ──────────────────────────────────────────────────────── */}
      <section id="about" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-16">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">About the system</h2>
            <p className="mt-3 text-sm text-muted-foreground">
              Manual house management leads to inconsistent records, missed attendance and
              disputed standings. {SYSTEM_BRANDING.name} centralizes those records so
              every role works from the same source of truth.
            </p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {[
              {
                title: "Accurate membership",
                body: "A student holds at most one active house assignment; transfers keep history.",
              },
              {
                title: "Verifiable participation",
                body: "Attendance is recorded once per student per event and corrections stay traceable.",
              },
              {
                title: "Transparent standings",
                body: "Totals derive from the point ledger, not from hand-edited numbers.",
              },
              {
                title: "Limited exposure",
                body: "Records are visible to roles that need them, enforced by the API — not just the UI.",
              },
            ].map((item) => (
              <li key={item.title} className="rounded-lg border border-border bg-card p-4">
                <p className="text-sm font-medium">{item.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{item.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── Houses ─────────────────────────────────────────────────────── */}
      <section id="houses" className="scroll-mt-20 border-y border-border bg-muted/30">
        <div className="mx-auto w-full max-w-6xl px-4 py-16">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-tight">The three houses</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              House identity comes from the system itself. Membership numbers are not
              published publicly.
            </p>
          </div>

          {housesQuery.isPending && (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-live="polite">
              {[0, 1, 2].map((index) => (
                <div key={index} className="h-56 animate-pulse rounded-xl border border-border bg-card" />
              ))}
              <span className="sr-only">Loading houses…</span>
            </div>
          )}

          {housesQuery.isError && (
            <div role="alert" className="mt-8 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
              <p className="font-medium text-destructive">Houses could not be loaded.</p>
              <p className="mt-1 text-muted-foreground">
                The system may be under maintenance. Please try again shortly.
              </p>
              <button
                type="button"
                onClick={() => housesQuery.refetch()}
                className="mt-3 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-accent"
              >
                Try again
              </button>
            </div>
          )}

          {housesQuery.isSuccess && housesQuery.data.length === 0 && (
            <p className="mt-8 rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              House information has not been published yet.
            </p>
          )}

          {housesQuery.isSuccess && housesQuery.data.length > 0 && (
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {housesQuery.data.map((house) => (
                <HouseCard key={house.id} house={house} />
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* ── Features ───────────────────────────────────────────────────── */}
      <section id="features" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-16">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-semibold tracking-tight">What the system covers</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Each module is backed by the same Laravel API, with authorization enforced on
            the server.
          </p>
        </div>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature) => (
            <li key={feature.title} className="rounded-xl border border-border bg-card p-4">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <feature.icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-semibold">{feature.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{feature.body}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* ── How it works ───────────────────────────────────────────────── */}
      <section id="how-it-works" className="scroll-mt-20 border-y border-border bg-muted/30">
        <div className="mx-auto w-full max-w-6xl px-4 py-16">
          <h2 className="text-2xl font-semibold tracking-tight">How it works</h2>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, index) => (
              <li key={step.title} className="rounded-xl border border-border bg-card p-4">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  {index + 1}
                </span>
                <p className="mt-3 text-sm font-semibold">{step.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Standings preview ──────────────────────────────────────────── */}
      <section id="standings" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Current standings</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Total points per house, calculated from approved point records.
            </p>
          </div>
          <Link
            to="/login"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Sign in for full rankings
          </Link>
        </div>

        <div className="mt-6 overflow-hidden rounded-xl border border-border bg-card">
          {rankingsQuery.isPending && (
            <div className="space-y-2 p-4" role="status" aria-live="polite">
              {[0, 1, 2].map((index) => (
                <div key={index} className="h-10 animate-pulse rounded bg-muted" />
              ))}
              <span className="sr-only">Loading standings…</span>
            </div>
          )}

          {rankingsQuery.isError && (
            <div role="alert" className="p-4 text-sm">
              <p className="font-medium text-destructive">Standings are unavailable right now.</p>
              <button
                type="button"
                onClick={() => rankingsQuery.refetch()}
                className="mt-2 rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent"
              >
                Try again
              </button>
            </div>
          )}

          {rankingsQuery.isSuccess && rankingsQuery.data.length === 0 && (
            <p className="p-6 text-center text-sm text-muted-foreground">
              No points have been awarded yet.
            </p>
          )}

          {rankingsQuery.isSuccess && rankingsQuery.data.length > 0 && (
            <table className="w-full text-sm">
              <caption className="sr-only">House standings by total points</caption>
              <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Rank</th>
                  <th scope="col" className="px-4 py-3 font-medium">House</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Points</th>
                </tr>
              </thead>
              <tbody>
                {rankingsQuery.data.map((row) => (
                  <tr key={row.house_id} className="border-t border-border">
                    <td className="px-4 py-3 font-mono text-xs">{row.rank}</td>
                    <td className="px-4 py-3 font-medium">{row.name} House</td>
                    <td className="px-4 py-3 text-right font-semibold">{row.total_points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* ── Members-only notice + CTA ──────────────────────────────────── */}
      <section className="border-t border-border bg-primary text-primary-foreground">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-14 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl font-semibold">Announcements and events are members-only</h2>
            <p className="text-sm text-primary-foreground/80">
              Published announcements, the event calendar, attendance history and reports are
              available after you sign in with an approved account.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/login"
              className="inline-flex h-11 items-center rounded-lg bg-primary-foreground px-5 text-sm font-medium text-primary hover:opacity-90"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="inline-flex h-11 items-center rounded-lg border border-primary-foreground/40 px-5 text-sm font-medium hover:bg-primary-foreground/10"
            >
              Create account
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

function HouseCard({ house }: { house: PublicHouse }) {
  const brand = houseBrand(house.name);

  return (
    <li className="flex h-full flex-col rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-3">
        {brand ? (
          <img
            src={brand.crest}
            alt={brand.crestAlt}
            className="h-14 w-14 rounded-lg object-contain"
            width={56}
            height={56}
            loading="lazy"
          />
        ) : (
          <span
            aria-hidden="true"
            className="h-4 w-4 rounded-full"
            style={{ backgroundColor: house.color_hex ?? "var(--color-primary)" }}
          />
        )}
        <div>
          <p className="text-sm font-semibold">{house.name} House</p>
          {house.motto && <p className="text-xs text-muted-foreground">{house.motto}</p>}
        </div>
      </div>
      {house.description && (
        <p className="mt-3 flex-1 text-sm text-muted-foreground">{house.description}</p>
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        Membership is maintained by the house administrators.
      </p>
    </li>
  );
}
