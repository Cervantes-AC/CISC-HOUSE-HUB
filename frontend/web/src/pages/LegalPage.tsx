import { Link } from "react-router-dom";
import { FileWarning } from "lucide-react";
import { SYSTEM_BRANDING } from "@/lib/branding";

type LegalKind = "privacy" | "terms";

const CONTENT: Record<LegalKind, { title: string; summary: string; points: string[] }> = {
  privacy: {
    title: "Privacy notice",
    summary:
      "The official privacy notice for this system has not been approved for publication yet. This page states only what the system actually records.",
    points: [
      "Accounts: full name, email address, role, activation state and the time of the last sign-in.",
      "Student records: student number, name, course, year level, house assignment, attendance and point history.",
      "Administrative changes are written to an audit trail with the acting account, the action and a timestamp.",
      "Announcements, event details and the rest of the authenticated area are not published publicly.",
    ],
  },
  terms: {
    title: "Terms of use",
    summary:
      "Formal terms of use have not been approved for publication yet. Until they are, access remains limited to accounts activated by an administrator.",
    points: [
      "Use only the account issued to you; do not share credentials.",
      "Records you create are administrative records — enter accurate information.",
      "Access is limited by role. Attempting to reach data outside your role is not permitted.",
      "Report suspected account misuse or incorrect records to the house administrators.",
    ],
  },
};

/**
 * Placeholder legal pages. Linked from the public footer and the registration
 * form so no control is dead — but clearly marked as pending rather than
 * inventing institutional policy (master prompt: never invent policy).
 */
export function LegalPage({ kind }: { kind: LegalKind }) {
  const page = CONTENT[kind];

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12">
      <p className="inline-flex items-center gap-2 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-700">
        <FileWarning className="h-3.5 w-3.5" aria-hidden="true" />
        Draft — pending official approval
      </p>

      <h1 className="mt-4 text-3xl font-semibold tracking-tight">{page.title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">{page.summary}</p>

      <ul className="mt-6 space-y-3">
        {page.points.map((point) => (
          <li key={point} className="rounded-lg border border-border bg-card p-4 text-sm">
            {point}
          </li>
        ))}
      </ul>

      <p className="mt-8 text-sm text-muted-foreground">
        Questions about {page.title.toLowerCase()} for {SYSTEM_BRANDING.name} should go to the CISC
        house administrators. Official contact details have not been published on this site.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          to="/"
          className="inline-flex h-10 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium hover:bg-accent"
        >
          Back to home
        </Link>
        <Link
          to="/login"
          className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}
