import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUp, FileWarning, Lock, ShieldCheck } from "lucide-react";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { SYSTEM_BRANDING } from "@/lib/branding";
import { cn } from "@/lib/utils";

type LegalKind = "privacy" | "terms";

interface LegalSection {
  id: string;
  title: string;
  paragraphs: string[];
  /** Items rendered as a list under the paragraphs. */
  points?: string[];
}

interface LegalDocument {
  title: string;
  summary: string;
  sections: LegalSection[];
}

/**
 * Draft legal copy. It states only what the system actually records and how
 * access actually works — no retention period, legal basis, consent
 * procedure or adoption claim is invented, because none has been confirmed
 * by the authorized source. The draft notice stays until that happens.
 */
const CONTENT: Record<LegalKind, LegalDocument> = {
  privacy: {
    title: "Privacy notice",
    summary:
      "The official privacy notice for this system has not been approved for publication yet. What follows states only what the system actually records and who can reach it.",
    sections: [
      {
        id: "status",
        title: "Status of this notice",
        paragraphs: [
          "This page is a draft. It is published so that nobody has to create an account without being able to see what the system stores, but it does not yet carry the approval of the college.",
        ],
        points: [
          "No retention period has been confirmed, so none is stated here.",
          "No legal basis or consent procedure has been confirmed, so none is claimed here.",
          "When an approved notice exists it will replace this page and be dated.",
        ],
      },
      {
        id: "account-data",
        title: "Account information",
        paragraphs: [
          "An account holds the information needed to identify you and to route work to the correct role.",
        ],
        points: [
          "Full name and email address.",
          "Role: administrator, house officer, faculty or student.",
          "Activation state and the time of the last sign-in.",
        ],
      },
      {
        id: "student-records",
        title: "Student records",
        paragraphs: [
          "Student records exist to keep house membership, attendance and the point ledger accurate. They are visible to the staff roles whose work requires them, and the API enforces that boundary independently of this page.",
        ],
        points: [
          "Student number, name, course and year level.",
          "Current house assignment, with previous assignments retained as history.",
          "Attendance records for events, including manual records and their reasons.",
          "Point awards and reversals, each with the account that recorded it.",
        ],
      },
      {
        id: "audit-trail",
        title: "Audit trail",
        paragraphs: [
          "Administrative changes are written to an audit trail recording the acting account, the action taken, the affected record and a timestamp. Audit entries are append-only. Corrections are recorded as new entries rather than by erasing the earlier one.",
        ],
      },
      {
        id: "public-information",
        title: "What is published publicly",
        paragraphs: [
          "The public site shows only approved public information: the names, descriptions and mottos of the three houses, and house totals in the standings. It does not show student-level records, individual attendance, private point history or internal reports.",
        ],
      },
      {
        id: "questions",
        title: "Questions",
        paragraphs: [
          `Questions about this notice for ${SYSTEM_BRANDING.name} should be directed to the CISC house administrators. Official contact details have not been published on this site.`,
        ],
      },
    ],
  },
  terms: {
    title: "Terms of use",
    summary:
      "Formal terms of use have not been approved for publication yet. Until they are, access remains limited to accounts activated by an administrator, and the expectations below apply.",
    sections: [
      {
        id: "status",
        title: "Status of these terms",
        paragraphs: [
          "This page is a draft. It describes how the system is expected to be used while access is limited to approved accounts.",
        ],
      },
      {
        id: "accounts",
        title: "Accounts and access",
        paragraphs: [
          "Accounts are created or approved by an administrator. Registering does not grant access on its own: a pending account becomes usable only after it is approved.",
        ],
        points: [
          "Use only the account issued to you; do not share credentials.",
          "Access is limited by role, and that limit is enforced by the API rather than by this interface.",
          "Report suspected account misuse to the house administrators.",
        ],
      },
      {
        id: "records",
        title: "Records you create",
        paragraphs: [
          "Records entered here are administrative records for the college. Enter accurate information and use the correction paths the system provides — attendance corrections, voided awards and recorded reasons — rather than attempting to rewrite history.",
        ],
      },
      {
        id: "availability",
        title: "Availability",
        paragraphs: [
          "The system may be unavailable during maintenance. Attendance and point corrections follow the rules enforced by the server, and no interface can override them.",
        ],
      },
      {
        id: "questions",
        title: "Questions",
        paragraphs: [
          `Questions about these terms for ${SYSTEM_BRANDING.name} should be directed to the CISC house administrators. Official contact details have not been published on this site.`,
        ],
      },
    ],
  },
};

/**
 * Legal document page. Linked from the public footer and the registration
 * form, so no control is dead — but clearly marked as pending rather than
 * inventing institutional policy (master prompt: never invent policy).
 */
export function LegalPage({ kind }: { kind: LegalKind }) {
  const page = CONTENT[kind];
  const { hash } = useLocation();
  const [activeId, setActiveId] = useState(page.sections[0]?.id ?? "");

  // The footer links to the page, not a section; a hash from a shared link
  // scrolls straight to the section it names.
  useEffect(() => {
    if (!hash) return;
    document.querySelector(hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [hash]);

  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-14 sm:px-6 sm:py-20">
      <div className="max-w-3xl">
        <SectionLabel>Legal</SectionLabel>

        <h1 className="mt-4 text-[2rem] font-medium leading-[1.08] tracking-[-0.03em] sm:text-[2.8rem]">
          {page.title}
        </h1>
        <p className="mt-3.5 text-base leading-relaxed text-muted-foreground">{page.summary}</p>

        <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-warning-line bg-warning-wash px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-warning">
          <FileWarning className="h-3.5 w-3.5" aria-hidden="true" />
          Draft — pending official approval
        </p>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:gap-14">
        {/* ── In-page navigation ─────────────────────────────────────── */}
        <nav aria-label={`${page.title} sections`} className="lg:sticky lg:top-24 lg:self-start">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
            Contents
          </p>
          <ol className="mt-3 space-y-0.5 border-l border-border">
            {page.sections.map((section, index) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  onClick={() => setActiveId(section.id)}
                  className={cn(
                    "-ml-px flex gap-2.5 border-l-2 py-1.5 pl-3 text-sm transition-colors duration-200 ease-quint",
                    activeId === section.id
                      ? "border-primary font-medium text-foreground"
                      : "border-transparent text-muted-foreground hover:border-line-strong hover:text-foreground",
                  )}
                >
                  <span className="font-mono text-[10px] leading-6 text-ink-subtle">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  {section.title}
                </a>
              </li>
            ))}
          </ol>

          <div className="mt-6 rounded-panel border border-border bg-surface-2 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium">
              <Lock className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              This page is a draft
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Approved policy replaces it when available. Nothing here claims institutional
              adoption.
            </p>
          </div>
        </nav>

        {/* ── Document body ──────────────────────────────────────────── */}
        <article className="min-w-0 space-y-10">
          {page.sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              aria-labelledby={`${section.id}-heading`}
              className="scroll-mt-24"
            >
              <h2
                id={`${section.id}-heading`}
                className="text-[1.15rem] font-normal tracking-[-0.02em]"
              >
                {section.title}
              </h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph} className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                  {paragraph}
                </p>
              ))}
              {section.points && (
                <ul className="mt-3 space-y-2">
                  {section.points.map((point) => (
                    <li key={point} className="flex gap-2.5 text-sm leading-relaxed">
                      <span
                        aria-hidden="true"
                        className="mt-2 h-1 w-1 shrink-0 rounded-full bg-line-strong"
                      />
                      <span className="text-muted-foreground">{point}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <div className="relative flex flex-wrap items-center gap-3 pt-6">
            <span aria-hidden="true" className="rule-fade absolute inset-x-0 top-0 h-px" />
            <Link
              to="/"
              className="inline-flex h-10 items-center rounded-full border border-border bg-surface-2 px-4 text-sm font-medium transition-colors duration-200 ease-quint hover:border-primary/45 hover:bg-accent"
            >
              Back to home
            </Link>
            <Link
              to="/login"
              className="inline-flex h-10 items-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground shadow-[0_14px_38px_-18px_var(--primary)] transition-colors duration-200 ease-quint hover:bg-primary/92"
            >
              Sign in
            </Link>
            <a
              href="#top"
              onClick={(event) => {
                event.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              Back to top
            </a>
          </div>

          <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            {SYSTEM_BRANDING.name} · {page.title} · draft
          </p>
        </article>
      </div>
    </div>
  );
}
