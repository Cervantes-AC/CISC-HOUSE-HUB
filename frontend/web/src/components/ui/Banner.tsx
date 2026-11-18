import { useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type BannerTone = "ok" | "err" | "info";

/**
 * One inline feedback primitive for every screen.
 *
 * Master prompt §24: a success message must not linger once it no longer
 * describes the current state. Success and info banners therefore dismiss
 * themselves after `autoHideMs`; errors stay until the user closes them,
 * because they usually explain something that still needs attention.
 *
 * The region is announced politely for success and assertively for errors so
 * screen-reader users hear the outcome without losing focus.
 */

const TONE_STYLES: Record<BannerTone, string> = {
  ok: "border-primary/30 bg-accent text-accent-foreground",
  err: "border-destructive/30 bg-destructive/[0.07] text-destructive",
  info: "border-border bg-surface-2 text-muted-foreground",
};

const TONE_ICONS = { ok: CheckCircle2, err: AlertTriangle, info: Info } as const;

interface BannerProps {
  tone: BannerTone;
  children: ReactNode;
  /** Extra content under the message (links, hints). */
  detail?: ReactNode;
  /** Milliseconds before a success/info banner disappears. 0 = never. */
  autoHideMs?: number;
  /** Called when the user closes it or the timer elapses. */
  onDismiss?: () => void;
  className?: string;
}

export function Banner({
  tone,
  children,
  detail,
  autoHideMs = 6000,
  onDismiss,
  className,
}: BannerProps) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    setVisible(true);
  }, [children]);

  useEffect(() => {
    if (tone === "err" || autoHideMs === 0 || !onDismiss) return;

    const timer = window.setTimeout(onDismiss, autoHideMs);
    return () => window.clearTimeout(timer);
  }, [tone, autoHideMs, onDismiss]);

  if (!visible) return null;

  const Icon = TONE_ICONS[tone];

  return (
    <div
      role={tone === "err" ? "alert" : "status"}
      aria-live={tone === "err" ? "assertive" : "polite"}
      className={cn(
        "flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm shadow-elev-1",
        TONE_STYLES[tone],
        className,
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{children}</p>
        {detail && <div className="mt-1 text-xs font-normal opacity-90">{detail}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={() => {
            setVisible(false);
            onDismiss();
          }}
          aria-label="Dismiss message"
          className="-mr-1 -mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full opacity-70 transition-opacity hover:bg-foreground/5 hover:opacity-100"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** Convenience state shape most screens already use. */
export interface BannerState {
  tone: BannerTone;
  text: string;
}
