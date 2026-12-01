import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Bot, Sparkles } from "lucide-react";
import { client } from "@/api/client";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { Skeleton } from "@/components/ui/Skeleton";
import { Surface } from "@/components/ui/Surface";
import { formatDate, formatTime } from "@/lib/format";

export type SummaryKind = "attendance" | "membership" | "analytics";

export interface AiSummary {
  kind: SummaryKind;
  generated_at: string;
  machine_generated: boolean;
  ai_available: boolean;
  model: string | null;
  summary: string | null;
  notice: string;
  insights: string[];
}

const PERIODS = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "365", label: "1 year" },
] as const;

/**
 * Asks the server for a plain-language summary of one report. The server
 * rebuilds the figures itself and sends only those to the model, so nothing
 * typed or shown here reaches it. When the model is unavailable the panel
 * still shows findings calculated from the data, and says which is which.
 */
export function AiSummaryPanel({ kind, days: fixedDays }: { kind: SummaryKind; days?: string }) {
  // A page that already has a period picker passes its value; otherwise the panel shows its own.
  const [ownDays, setDays] = useState("30");
  const days = fixedDays ?? ownDays;

  const generate = useMutation({
    mutationFn: async (): Promise<AiSummary> => {
      const { data, error } = await client.POST("/v1/reports/summary", {
        body: { kind, days: Number(days) } as never,
      });
      if (error) throw new Error((error as { message?: string }).message ?? "The summary could not be created.");
      const body = data as unknown as { data?: AiSummary } | undefined;
      if (!body?.data) throw new Error("The summary could not be created.");
      return body.data;
    },
  });

  const result = generate.data;

  return (
    <Surface padding="md" className="space-y-4 print:break-inside-avoid" aria-label="AI summary">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold">AI summary</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {fixedDays === undefined && (
            <Segmented
              label="Period for the summary"
              options={PERIODS}
              value={days as (typeof PERIODS)[number]["value"]}
              onChange={setDays}
            />
          )}
          <Button size="sm" onClick={() => generate.mutate()} disabled={generate.isPending}>
            {generate.isPending ? "Writing…" : result ? "Write again" : "Write summary"}
          </Button>
        </div>
      </div>

      {!result && !generate.isPending && !generate.isError && (
        <p className="text-sm text-muted-foreground">
          Writes a short summary of the last {days} days from the figures in this report. It can take up to a minute.
        </p>
      )}

      {generate.isPending && (
        <div role="status" aria-live="polite" className="space-y-2">
          <span className="sr-only">Writing the summary</span>
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      )}

      {generate.isError && (
        <Banner tone="err" autoHideMs={0}>
          {generate.error.message}
        </Banner>
      )}

      {result && !generate.isPending && (
        <div className="space-y-3">
          <Banner tone={result.ai_available ? "info" : "err"} autoHideMs={0}>
            {result.notice}
          </Banner>

          {result.summary && (
            <div className="rounded-lg border border-border bg-surface-2 p-4">
              <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <Bot className="h-3.5 w-3.5" aria-hidden="true" /> Written by AI ({result.model})
              </p>
              <p className="whitespace-pre-line text-sm leading-relaxed">{result.summary}</p>
            </div>
          )}

          <div>
            <h3 className="mb-1.5 text-sm font-semibold">Calculated from the data</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {result.insights.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-muted-foreground">
            Created {formatDate(result.generated_at)} {formatTime(result.generated_at)}
          </p>
        </div>
      )}
    </Surface>
  );
}
