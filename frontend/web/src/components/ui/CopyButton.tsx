import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

interface CopyButtonProps {
  /** Text placed on the clipboard — an id, deep link or token. */
  value: string;
  /** Names what is being copied, e.g. "Copy entity id". */
  label: string;
  className?: string;
}

/**
 * One-tap copy for values a reader would otherwise retype (record ids, the
 * venue deep link). The confirmation is both visual (icon swap) and announced
 * through a live region, because a silent copy leaves no evidence it worked.
 */
export function CopyButton({ value, label, className }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1_600);
    } catch {
      // Clipboard permission can be refused (insecure context, denied grant).
      // Leave the value selectable rather than claiming a copy that failed.
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground",
        "transition-colors duration-200 ease-quint hover:bg-foreground/5 hover:text-foreground",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        copied && "text-primary",
        className,
      )}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? "Copied to clipboard" : ""}
      </span>
    </button>
  );
}
