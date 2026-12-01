import { useState } from "react";
import type { DesktopAiSummary, DesktopSummaryKind } from "../../../shared/api";

const PERIODS = [
  { value: 7, label: "Last 7 days" },
  { value: 30, label: "Last 30 days" },
  { value: 90, label: "Last 90 days" },
  { value: 365, label: "Last year" },
] as const;

interface AiSummaryPanelProps {
  kind: DesktopSummaryKind;
  /** A page that already has a period picker passes its value; otherwise the panel shows its own. */
  days?: number;
}

/**
 * A short written summary of one report. The server rebuilds the figures and
 * sends only those to the model; if the model is off, the findings calculated
 * from the same figures are still shown, and the notice says which is which.
 */
export function AiSummaryPanel({ kind, days: fixedDays }: AiSummaryPanelProps) {
  const [ownDays, setOwnDays] = useState(30);
  const days = fixedDays ?? ownDays;
  const [result, setResult] = useState<DesktopAiSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function write() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await window.desktop.summarizeReport({ kind, days }));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "The summary could not be created.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ai-summary" aria-labelledby={`ai-summary-${kind}`}>
      <div className="ai-summary-head">
        <h2 id={`ai-summary-${kind}`}>AI summary</h2>
        <div className="ai-summary-actions">
          {fixedDays === undefined && (
            <label>
              Period
              <select value={ownDays} disabled={busy} onChange={(event) => setOwnDays(Number(event.target.value))}>
                {PERIODS.map((period) => <option key={period.value} value={period.value}>{period.label}</option>)}
              </select>
            </label>
          )}
          <button className="primary-button" type="button" disabled={busy} onClick={() => void write()}>
            {busy ? "Writing…" : result ? "Write again" : "Write summary"}
          </button>
        </div>
      </div>

      {!result && !busy && !error && (
        <p className="module-state">Writes a short summary of the last {days} days from this report's figures. It can take up to a minute.</p>
      )}
      {busy && <p className="module-state" role="status">Writing the summary…</p>}
      {error && <p className="module-error" role="alert">{error}</p>}

      {result && !busy && (
        <div className="ai-summary-body">
          <p className={result.ai_available ? "ai-summary-notice" : "module-error"} role={result.ai_available ? "status" : "alert"}>{result.notice}</p>
          {result.summary && (
            <blockquote className="ai-summary-text">
              <small>Written by AI ({result.model})</small>
              <p>{result.summary}</p>
            </blockquote>
          )}
          <h3>Calculated from the data</h3>
          <ul>{result.insights.map((line) => <li key={line}>{line}</li>)}</ul>
          <small>Created {new Date(result.generated_at).toLocaleString()}</small>
        </div>
      )}
    </section>
  );
}
