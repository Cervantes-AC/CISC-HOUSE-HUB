import { Link } from "react-router-dom";
import { motion } from "motion/react";
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  Home,
  Megaphone,
  ScanLine,
  ScrollText,
  ShieldCheck,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import { usePublicHouses, usePublicRankings } from "@/features/public/api";
import { HOUSE_BRANDING, houseBrand, SYSTEM_BRANDING, type HouseSlug } from "@/lib/branding";
import type { PublicHouse } from "@/lib/api-types";
import { Reveal } from "@/components/ui/Reveal";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { Skeleton } from "@/components/ui/Skeleton";
import { Surface } from "@/components/ui/Surface";
import { TiltPanel } from "@/components/ui/TiltPanel";
import { EASE_QUINT, listItem, stagger, VIEWPORT } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** Fixed order: the hero reads left-to-right as Java, Python, Perl. */
const HOUSE_ORDER: HouseSlug[] = ["java", "python", "perl"];

/** Pillar heights are deliberately uneven — an editorial skyline, not a bar chart. */
const PILLAR_HEIGHT = ["sm:h-52 lg:h-60", "sm:h-64 lg:h-72", "sm:h-56 lg:h-64"];

const PROMISES: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: ShieldCheck,
    title: "Role-based access",
    body: "Students, officers and administrators see only what their role allows.",
  },
  {
    icon: ScrollText,
    title: "Auditable records",
    body: "Points and administrative changes are recorded, never silently overwritten.",
  },
  {
    icon: ScanLine,
    title: "Server-validated check-in",
    body: "Event attendance is verified against a single-use, expiring QR token.",
  },
];

const PRINCIPLES = [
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
];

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

  return (
    <>
      {/* ── Hero ───────────────────────────────────────────────────────────
          Dark in both themes on purpose: the page opens like a printed cover,
          and the house pillars supply the only saturated color above the fold. */}
      <section className="relative isolate overflow-hidden bg-ink-deep text-white">
        <div aria-hidden="true" className="tex-aurora pointer-events-none absolute inset-0" />
        <div
          aria-hidden="true"
          className="tex-grid mask-fade-b pointer-events-none absolute inset-0 opacity-[0.16]"
        />
        <div aria-hidden="true" className="tex-grain pointer-events-none absolute inset-0" />

        <div className="relative mx-auto grid w-full max-w-6xl gap-14 px-5 pb-20 pt-14 sm:px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-12 lg:pb-24 lg:pt-20">
          <motion.div
            variants={stagger(0.09, 0.05)}
            initial="hidden"
            animate="visible"
            className="max-w-2xl"
          >
            <motion.p
              variants={listItem}
              className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-white/55"
            >
              <span aria-hidden="true" className="h-px w-8 bg-cisc-yellow/70" />
              CISC college house system
            </motion.p>

            <motion.h1
              variants={listItem}
              className="mt-6 text-[2.6rem] font-semibold leading-[0.94] tracking-[-0.035em] sm:text-6xl lg:text-[4.4rem]"
            >
              Every house. Every event.
              <span className="mt-2 block text-cisc-yellow">One reliable record.</span>
            </motion.h1>

            <motion.p
              variants={listItem}
              className="mt-6 max-w-xl text-base leading-relaxed text-white/70 sm:text-lg"
            >
              {SYSTEM_BRANDING.name} brings student records, house assignments, events,
              attendance, points and standings together in one auditable system for the CISC
              college houses — Java, Python and Perl.
            </motion.p>

            <motion.div variants={listItem} className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/login"
                className="group inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-ink-deep transition-colors duration-200 ease-quint hover:bg-cisc-yellow"
              >
                Sign in
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 ease-quint group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
              <a
                href="#houses"
                className="inline-flex h-12 items-center rounded-full border border-white/25 px-6 text-sm font-medium text-white transition-colors duration-200 ease-quint hover:border-white/50 hover:bg-white/10"
              >
                Explore the houses
              </a>
            </motion.div>

            <motion.p variants={listItem} className="mt-6 text-xs text-white/55">
              New accounts are reviewed by an administrator before first sign-in.
            </motion.p>
          </motion.div>

          {/* Skyline of the three houses — the real crests on tinted banners */}
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, ease: EASE_QUINT, delay: 0.18 }}
            className="relative"
          >
            <ul aria-label="The three CISC houses" className="grid grid-cols-3 items-end gap-3 sm:gap-5">
              {HOUSE_ORDER.map((slug, index) => {
                const brand = HOUSE_BRANDING[slug];

                return (
                  <li key={slug} className="group relative">
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 bottom-2 h-16 rounded-full opacity-0 blur-2xl transition-opacity duration-500 ease-quint group-hover:opacity-70"
                      style={{ backgroundColor: brand.colorVar }}
                    />
                    <div
                      className={cn(
                        "relative flex items-center justify-center overflow-hidden rounded-xl border border-white/15 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.95)] transition-transform duration-500 ease-quint group-hover:-translate-y-2",
                        PILLAR_HEIGHT[index],
                      )}
                      style={{
                        // A soft top-light plus a centred spotlight keep even the
                        // darkest token (Python is near-black) reading as a lit
                        // panel, and give the cut-out crest something to sit on.
                        backgroundImage: `linear-gradient(160deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.02) 38%, transparent 62%), radial-gradient(circle at 50% 44%, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.07) 34%, transparent 64%), linear-gradient(158deg, ${brand.colorVar} 0%, color-mix(in oklab, ${brand.colorVar} 66%, var(--ink-deep)) 100%)`,
                      }}
                    >
                      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-white/25" />
                      {/* Transparent cut-out (scripts/make-crest-cutouts.mjs), so
                          the crest floats on the tinted banner with no white
                          box. The name is printed underneath, so the image
                          stays decorative. */}
                      <img
                        src={brand.crestCutout}
                        alt=""
                        width={640}
                        height={640}
                        decoding="async"
                        className="relative h-16 w-16 object-contain drop-shadow-[0_14px_20px_rgba(0,0,0,0.55)] transition-transform duration-500 ease-quint group-hover:scale-[1.05] sm:h-28 sm:w-28"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-3 bottom-2 h-0.5 rounded-full opacity-80"
                        style={{ backgroundColor: brand.accentVar }}
                      />
                    </div>
                    <p className="mt-4 text-center font-mono text-[10px] uppercase tracking-[0.22em] text-white/55">
                      {brand.name}
                    </p>
                  </li>
                );
              })}
            </ul>
            <div
              aria-hidden="true"
              className="mt-5 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
            />
          </motion.div>
        </div>
      </section>

      {/* ── Promise band ───────────────────────────────────────────────── */}
      <section aria-label="System guarantees" className="border-b border-border bg-card">
        <ul className="mx-auto grid w-full max-w-6xl divide-y divide-border px-5 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-6">
          {PROMISES.map((promise) => (
            <li key={promise.title} className="flex gap-3 py-6 sm:px-6 sm:first:pl-0 sm:last:pr-0">
              <promise.icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold">{promise.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{promise.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* ── About ──────────────────────────────────────────────────────── */}
      <section id="about" className="mx-auto w-full max-w-6xl scroll-mt-24 px-5 py-20 sm:px-6 sm:py-28">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-16">
          <Reveal>
            <SectionLabel>About the system</SectionLabel>
            <h2 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">
              One source of truth for house records.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              Manual house management leads to inconsistent records, missed attendance and
              disputed standings. {SYSTEM_BRANDING.name} centralizes those records so every
              role works from the same source of truth.
            </p>
          </Reveal>

          <Reveal delay={0.08}>
            <ul className="grid border-t border-border sm:grid-cols-2">
              {PRINCIPLES.map((item) => (
                <li
                  key={item.title}
                  className="border-b border-border py-6 sm:px-6 sm:first:pl-0 sm:[&:nth-child(2n+1)]:border-r sm:[&:nth-child(2n+1)]:pl-0"
                >
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* ── Houses ─────────────────────────────────────────────────────── */}
      <section id="houses" className="scroll-mt-24 border-y border-border bg-surface-2">
        <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-6 sm:py-28">
          <Reveal className="max-w-2xl">
            <SectionLabel>Houses</SectionLabel>
            <h2 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">
              The three houses
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              House identity comes from the system itself. Membership numbers are not
              published publicly.
            </p>
          </Reveal>

          {housesQuery.isPending && (
            <div
              className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
              role="status"
              aria-live="polite"
            >
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-72 rounded-panel" />
              ))}
              <span className="sr-only">Loading houses…</span>
            </div>
          )}

          {housesQuery.isError && (
            <div
              role="alert"
              className="mt-10 flex flex-col items-start gap-3 rounded-panel border border-destructive/30 bg-destructive/5 p-5 text-sm"
            >
              <div>
                <p className="font-medium text-destructive">Houses could not be loaded.</p>
                <p className="mt-1 text-muted-foreground">
                  The system may be under maintenance. Please try again shortly.
                </p>
              </div>
              <button
                type="button"
                onClick={() => housesQuery.refetch()}
                className="rounded-full border border-border bg-card px-4 py-1.5 text-xs font-medium transition-colors hover:bg-accent"
              >
                Try again
              </button>
            </div>
          )}

          {housesQuery.isSuccess && housesQuery.data.length === 0 && (
            <p className="mt-10 rounded-panel border border-dashed border-line-strong p-8 text-center text-sm text-muted-foreground">
              House information has not been published yet.
            </p>
          )}

          {housesQuery.isSuccess && housesQuery.data.length > 0 && (
            <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {housesQuery.data.map((house, index) => (
                <Reveal
                  as="li"
                  key={house.id}
                  delay={index * 0.07}
                  className="h-full list-none"
                >
                  <HouseCard house={house} />
                </Reveal>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* ── Features ───────────────────────────────────────────────────── */}
      <section id="features" className="mx-auto w-full max-w-6xl scroll-mt-24 px-5 py-20 sm:px-6 sm:py-28">
        <Reveal className="max-w-2xl">
          <SectionLabel>Modules</SectionLabel>
          <h2 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">
            What the system covers
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            Each module is backed by the same Laravel API, with authorization enforced on the
            server.
          </p>
        </Reveal>

        <motion.ul
          variants={stagger(0.05)}
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT}
          className="mt-10 grid gap-px overflow-hidden rounded-panel border border-border bg-border sm:grid-cols-2 lg:grid-cols-4"
        >
          {FEATURES.map((feature) => (
            <motion.li
              key={feature.title}
              variants={listItem}
              className="group bg-background p-5 transition-colors duration-200 ease-quint hover:bg-surface-2 sm:p-6"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-foreground transition-transform duration-300 ease-quint group-hover:-translate-y-0.5">
                <feature.icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-sm font-semibold">{feature.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {feature.body}
              </p>
            </motion.li>
          ))}
        </motion.ul>
      </section>

      {/* ── How it works ───────────────────────────────────────────────── */}
      <section id="how-it-works" className="scroll-mt-24 border-y border-border bg-surface-2">
        <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-6 sm:py-28">
          <Reveal>
            <SectionLabel>Process</SectionLabel>
            <h2 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">
              How it works
            </h2>
          </Reveal>

          <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {STEPS.map((step, index) => (
              <Reveal as="li" key={step.title} delay={index * 0.06}>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-ink-subtle">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span aria-hidden="true" className="h-px flex-1 bg-line-strong" />
                </div>
                <h3 className="mt-4 text-sm font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Standings ──────────────────────────────────────────────────── */}
      <section id="standings" className="mx-auto w-full max-w-6xl scroll-mt-24 px-5 py-20 sm:px-6 sm:py-28">
        <Reveal className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <SectionLabel>Standings</SectionLabel>
            <h2 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">
              Current standings
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              Total points per house, calculated from approved point records.
            </p>
          </div>
          <Link
            to="/login"
            className="text-sm font-medium text-primary underline-offset-4 transition-colors hover:underline"
          >
            Sign in for full rankings
          </Link>
        </Reveal>

        <Reveal delay={0.08} className="mt-8">
          <StandingsPanel />
        </Reveal>
      </section>

      {/* ── Members-only CTA ───────────────────────────────────────────── */}
      <section className="relative isolate overflow-hidden bg-ink-deep text-white">
        <div aria-hidden="true" className="tex-aurora pointer-events-none absolute inset-0 opacity-90" />
        <div aria-hidden="true" className="tex-grain pointer-events-none absolute inset-0" />

        <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-16 sm:px-6 sm:py-20 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <SectionLabel className="text-white/60">Members only</SectionLabel>
            <h2 className="mt-5 text-2xl font-semibold tracking-tight sm:text-3xl">
              Announcements and events are members-only
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-white/65">
              Published announcements, the event calendar, attendance history and reports are
              available after you sign in with an approved account.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/login"
              className="inline-flex h-12 items-center rounded-full bg-white px-6 text-sm font-semibold text-ink-deep transition-colors duration-200 ease-quint hover:bg-cisc-yellow"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="inline-flex h-12 items-center rounded-full border border-white/25 px-6 text-sm font-medium transition-colors duration-200 ease-quint hover:border-white/50 hover:bg-white/10"
            >
              Create account
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

/** Standings preview: the same numbers the API returns, with a visual scale. */
function StandingsPanel() {
  const rankingsQuery = usePublicRankings();
  const rows = rankingsQuery.data ?? [];
  const maxPoints = Math.max(1, ...rows.map((row) => row.total_points));

  if (rankingsQuery.isPending) {
    return (
      <Surface padding="md" role="status" aria-live="polite">
        <div className="space-y-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-12" />
          ))}
        </div>
        <span className="sr-only">Loading standings…</span>
      </Surface>
    );
  }

  if (rankingsQuery.isError) {
    return (
      <Surface tone="sunken" padding="md" role="alert">
        <p className="text-sm font-medium text-destructive">Standings are unavailable right now.</p>
        <button
          type="button"
          onClick={() => rankingsQuery.refetch()}
          className="mt-3 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-medium transition-colors hover:bg-accent"
        >
          Try again
        </button>
      </Surface>
    );
  }

  if (rows.length === 0) {
    return (
      <Surface tone="sunken" padding="lg">
        <p className="text-center text-sm text-muted-foreground">No points have been awarded yet.</p>
      </Surface>
    );
  }

  return (
    <Surface padding="none">
      <table className="w-full text-sm">
        <caption className="sr-only">House standings by total points</caption>
        <thead className="border-b border-border bg-surface-2 text-left font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
          <tr>
            <th scope="col" className="px-5 py-3.5 font-medium">
              Rank
            </th>
            <th scope="col" className="px-5 py-3.5 font-medium">
              House
            </th>
            <th scope="col" className="px-5 py-3.5 text-right font-medium">
              Points
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const brand = houseBrand(row.name);
            const barColor = brand?.colorVar ?? "var(--primary)";

            return (
              <tr
                key={row.house_id}
                className="border-b border-border/70 transition-colors duration-200 last:border-b-0 hover:bg-surface-2/70"
              >
                <td className="w-16 px-5 py-4 font-mono text-xs text-ink-subtle">{row.rank}</td>
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: barColor }}
                    />
                    <span className="font-medium">{row.name} House</span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="mt-2 h-1 w-full max-w-56 overflow-hidden rounded-full bg-surface-3"
                  >
                    <div
                      className="h-full rounded-full transition-[width] duration-700 ease-quint"
                      style={{
                        width: `${Math.round((row.total_points / maxPoints) * 100)}%`,
                        backgroundColor: barColor,
                      }}
                    />
                  </div>
                </td>
                <td className="px-5 py-4 text-right text-lg font-semibold tabular">
                  {row.total_points}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Surface>
  );
}

function HouseCard({ house }: { house: PublicHouse }) {
  const brand = houseBrand(house.name);
  const accent = brand?.colorVar ?? "var(--primary)";

  return (
    <div className="h-full">
      <TiltPanel className="group h-full">
        <Surface padding="none" texture className="flex h-full flex-col">
          <div className="relative flex items-center justify-center border-b border-border/70 bg-surface-2 px-6 py-8">
            <span
              aria-hidden="true"
              className="absolute bottom-5 h-16 w-24 rounded-full opacity-25 blur-2xl transition-opacity duration-500 ease-quint group-hover:opacity-45"
              style={{ backgroundColor: accent }}
            />
            {brand ? (
              /* The crest files are JPEG art wrapped in an <svg>, so they carry
                 an opaque white plate. Mount it as a printed emblem rather than
                 blending it into the surface — a multiply blend would erase the
                 crest in the dark theme. */
              <span className="relative overflow-hidden rounded-2xl border border-border/60 bg-white shadow-[0_12px_28px_-18px_rgba(0,0,0,0.55)] transition-transform duration-500 ease-quint group-hover:scale-[1.03]">
                <img
                  src={brand.crest}
                  alt={brand.crestAlt}
                  width={112}
                  height={112}
                  loading="lazy"
                  decoding="async"
                  className="block h-24 w-24 object-contain sm:h-28 sm:w-28"
                />
              </span>
            ) : (
              <span
                aria-hidden="true"
                className="relative h-16 w-16 rounded-full"
                style={{ backgroundColor: house.color_hex ?? "var(--primary)" }}
              />
            )}
          </div>

          <div className="flex flex-1 flex-col p-5 sm:p-6">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-lg font-semibold tracking-tight">{house.name} House</h3>
              <span
                aria-hidden="true"
                className="h-1.5 w-8 shrink-0 rounded-full"
                style={{ backgroundColor: brand?.accentVar ?? accent }}
              />
            </div>

            {house.motto && (
              <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.18em] text-ink-subtle">
                {house.motto}
              </p>
            )}

            <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
              {house.description ?? "House membership is maintained by the house administrators."}
            </p>
          </div>
        </Surface>
      </TiltPanel>
    </div>
  );
}
