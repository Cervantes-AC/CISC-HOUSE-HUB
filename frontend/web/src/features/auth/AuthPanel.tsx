import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, type LucideIcon } from "lucide-react";
import { HouseRibbon } from "@/components/ui/HouseRibbon";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { Surface } from "@/components/ui/Surface";
import { cn } from "@/lib/utils";

/**
 * Shared building blocks for the account screens.
 *
 * Sign-in, registration and both password flows are the same shape — heading,
 * optional alert, a panel, a switch link — so the shape lives here once and the
 * pages only supply their fields and copy.
 */

interface AuthHeadingProps {
  title: string;
  description: ReactNode;
  eyebrow?: string;
}

export function AuthHeading({ title, description, eyebrow }: AuthHeadingProps) {
  return (
    <div>
      {eyebrow && <SectionLabel>{eyebrow}</SectionLabel>}
      <h1 className="mt-4 text-[1.9rem] font-medium leading-[1.1] tracking-[-0.03em] sm:text-[2.15rem]">
        {title}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{description}</p>
    </div>
  );
}

/** Form-level failure: assertive so the message is announced immediately. */
export function AuthAlert({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      aria-live="assertive"
      className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-3 text-sm text-destructive"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** The panel a form sits in. The house ribbon across its head ties a form to
 *  the same signature the shell uses, so an auth screen and a modal feel like
 *  parts of one product. */
export function AuthCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Surface padding="md" className={cn("relative overflow-hidden pt-6 sm:p-7 sm:pt-8", className)}>
      <HouseRibbon className="absolute inset-x-0 top-0" />
      {children}
    </Surface>
  );
}

interface AuthResultProps {
  icon: LucideIcon;
  tone?: "success" | "danger";
  title: string;
  message: ReactNode;
  children?: ReactNode;
}

/** Terminal state for a flow (registration received, link expired, …). */
export function AuthResult({
  icon: Icon,
  tone = "success",
  title,
  message,
  children,
}: AuthResultProps) {
  return (
    <Surface padding="lg" texture className="text-center">
      <span
        className={cn(
          "mx-auto flex h-12 w-12 items-center justify-center rounded-full",
          tone === "success" ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive",
        )}
      >
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <h1 className="mt-5 text-[1.5rem] font-medium leading-tight tracking-[-0.03em] sm:text-[1.8rem]">
        {title}
      </h1>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
        {message}
      </p>
      {children && <div className="mt-6 space-y-2">{children}</div>}
    </Surface>
  );
}

interface AuthSwitchProps {
  prompt: string;
  label: string;
  to: string;
}

/** "No account yet? Create one" — the exit from any auth screen. */
export function AuthSwitch({ prompt, label, to }: AuthSwitchProps) {
  return (
    <p className="text-center text-sm text-muted-foreground">
      {prompt}{" "}
      <Link to={to} className="font-medium text-primary underline-offset-4 hover:underline">
        {label}
      </Link>
    </p>
  );
}
