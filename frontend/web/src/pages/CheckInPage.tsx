import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, ClipboardPaste, QrCode, RefreshCw, X } from "lucide-react";
import { client } from "@/api/client";
import { QrScanner } from "@/components/QrScanner";
import { parseCheckinCode } from "@/lib/checkinCode";
import { Button } from "@/components/ui/Button";
import { DataState } from "@/components/ui/DataState";
import { Field } from "@/components/ui/Field";
import { IconButton } from "@/components/ui/IconButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { Skeleton } from "@/components/ui/Skeleton";
import { Surface } from "@/components/ui/Surface";
import { useCheckIn } from "@/features/attendance/api";
import { formatTime } from "@/lib/format";
import { invalidateAfterWrite } from "@/lib/invalidate";
import { cn } from "@/lib/utils";

/** The subset of EventResource the check-in screen needs. */
interface OpenEvent {
  id: number;
  title: string;
  status: string;
  venue_name: string | null;
  starts_at: string;
  ends_at: string;
  checkin_opens_at: string | null;
  checkin_closes_at: string | null;
}

type Feedback = { tone: "ok" | "err" | "info"; text: string } | null;

/** An event is scannable when it is live and its check-in window includes now. */
function isOpenNow(event: OpenEvent, now: number): boolean {
  if (event.status !== "scheduled" && event.status !== "ongoing") return false;
  // Same fallback as the server (Event::checkinOpensAt / checkinClosesAt) and mobile.
  const opens = Date.parse(event.checkin_opens_at ?? event.starts_at);
  const closes = Date.parse(event.checkin_closes_at ?? event.ends_at);
  return now >= opens && now <= closes;
}

export function CheckInPage() {
  const [params] = useSearchParams();
  const queryClient = useQueryClient();

  const linkedEventId = Number(params.get("event")) || null;
  const linkedToken = params.get("token") ?? "";

  const [eventId, setEventId] = useState<number | null>(linkedEventId);
  const [token, setToken] = useState(linkedToken.trim().toLowerCase());
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [scanning, setScanning] = useState(false);

  const checkIn = useCheckIn();

  const eventsQuery = useQuery({
    queryKey: ["events", "checkin"],
    queryFn: async (): Promise<OpenEvent[]> => {
      const { data, error } = await client.GET("/v1/events", {
        params: { query: { per_page: 100 } as never },
      });
      // A failed load must not masquerade as "no events are open right now".
      if (error) throw new Error(error.message ?? "Open events could not be loaded.");
      const rows = (data as unknown as { data?: OpenEvent[] })?.data ?? [];
      const now = Date.now();
      return rows.filter((event) => isOpenNow(event, now));
    },
  });

  // A deep-linked event wins once the list arrives, even if it loads after mount.
  useEffect(() => {
    if (eventId === null && linkedEventId !== null) setEventId(linkedEventId);
  }, [linkedEventId, eventId]);

  const selected = useMemo(
    () => eventsQuery.data?.find((event) => event.id === eventId) ?? null,
    [eventsQuery.data, eventId],
  );

  // The venue QR carries a hex token; officers' phones and the desktop app show a six-digit code.
  const tokenValidShape = /^(\d{6}|[0-9a-f]{8,64})$/.test(token);

  /**
   * Venue codes are copied between devices often enough that typing 16 hex
   * characters is a real failure mode. Only the first hex run is taken, so a
   * whole QR deep link pasted from a chat thread still works.
   */
  async function pasteCode() {
    try {
      const text = (await navigator.clipboard.readText()).trim().toLowerCase();
      // In a link, the token parameter wins: a server name can also look like hex.
      const linked = text.match(/[?&]token=([0-9a-f]{8,64})/)?.[1];
      const code =
        linked ??
        text.match(/[0-9a-f]{8,64}/)?.[0] ??
        text.replace(/[\s-]/g, "").match(/^\d{6}$/)?.[0];
      if (!code) {
        setFeedback({ tone: "err", text: "The clipboard doesn't hold a check-in code." });
        return;
      }
      setToken(code);
      setFeedback(null);
    } catch {
      setFeedback({
        tone: "info",
        text: "Clipboard access was refused — type or scan the code instead.",
      });
    }
  }

  /** A scanned code fills in the token (and the event, if the QR names one) and checks in at once. */
  const onScanned = useCallback(
    (text: string) => {
      setScanning(false);
      const code = parseCheckinCode(text);
      if (!code) {
        setFeedback({ tone: "err", text: "That isn't a House Hub check-in code. Scan the venue QR." });
        return;
      }
      setToken(code.token);
      if (code.eventId !== null) setEventId(code.eventId);
      submit({ eventId: code.eventId ?? eventId, token: code.token });
    },
    // submit reads the latest state through its own closure on each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [eventId],
  );

  const onScanError = useCallback((text: string) => {
    setScanning(false);
    setFeedback({ tone: "info", text });
  }, []);

  function submit(override?: { eventId: number | null; token: string }) {
    const chosenEvent = override ? override.eventId : eventId;
    const chosenToken = override ? override.token : token;
    if (chosenEvent === null) {
      setFeedback({ tone: "err", text: "Choose the event you're attending." });
      return;
    }
    if (!/^(\d{6}|[0-9a-f]{8,64})$/.test(chosenToken)) {
      setFeedback({ tone: "err", text: "Scan the venue QR or enter the code shown beneath it." });
      return;
    }
    setFeedback(null);
    checkIn.mutate(
      { event_id: chosenEvent, token: chosenToken },
      {
        onSuccess: () => {
          // A check-in changes this student's attendance and the event totals.
          invalidateAfterWrite(queryClient, ["attendance", "reports"]);
          queryClient.invalidateQueries({ queryKey: ["events", "checkin"] });
          setFeedback({ tone: "ok", text: "You're checked in. Have a great event!" });
          setToken("");
        },
        onError: (err: Error) => {
          setFeedback({ tone: "err", text: err.message });
          if (
            err instanceof Error &&
            "status" in err &&
            (err as { status?: number }).status === 409
          ) {
            // Duplicate: the earlier check-in is authoritative, drop the stale token.
            setToken("");
          }
        },
      },
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Attendance"
        title="Event check-in"
        description="Scan the QR displayed at the venue and check in. Every attempt is validated on the server — timing and eligibility are decided by Laravel, not this page."
        actions={
          <IconButton
            // Not "event…": the event picker is reached by that word in the
            // form, and two controls answering to it is ambiguous.
            label="Reload open check-ins"
            icon={RefreshCw}
            busy={eventsQuery.isFetching}
            onClick={() => eventsQuery.refetch()}
          />
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        {/* ── Step 1: which event ─────────────────────────────────────── */}
        <Surface padding="md">
          <SectionLabel>Step 1</SectionLabel>
          <h2 className="mt-2.5 text-[1.15rem] font-medium tracking-[-0.01em]">
            Choose your event
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Only events with check-in open right now are listed.
          </p>

          <div className="mt-4">
            <DataState
              query={eventsQuery}
              empty={(rows) => rows.length === 0}
              emptyHint="No events are open for check-in at this moment. Ask an organizer to start the event."
              skeleton={<Skeleton className="h-10 w-full" />}
              render={(rows) =>
                rows.length === 0 ? null : (
                  <label className="block space-y-1.5">
                    <span className="block text-sm font-medium">Event</span>
                    <select
                      value={eventId ?? ""}
                      onChange={(e) => {
                        setEventId(e.target.value ? Number(e.target.value) : null);
                        setFeedback(null);
                      }}
                      className="control"
                    >
                      <option value="">Select an event…</option>
                      {rows.map((event) => (
                        <option key={event.id} value={event.id}>
                          {event.title}
                          {event.venue_name ? ` · ${event.venue_name}` : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                )
              }
            />
          </div>

          {selected && (
            <p className="mt-3 text-xs text-muted-foreground">
              Check-in closes {formatTime(selected.checkin_closes_at)}.
            </p>
          )}
        </Surface>

        {/* ── Step 2: the code ────────────────────────────────────────── */}
        <Surface padding="md">
          <SectionLabel>Step 2</SectionLabel>
          <h2 className="mt-2.5 text-[1.15rem] font-medium tracking-[-0.01em]">
            Scan or enter the code
          </h2>

          <div className="mt-3 flex items-start gap-3 rounded-xl border border-border bg-accent p-3">
            <QrCode className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <p className="text-xs text-accent-foreground">
              Point your camera at the rotating QR at the venue. The code refreshes every few
              seconds, so scan it and check in promptly.
            </p>
          </div>

          <div className="mt-3 space-y-2">
            {scanning ? (
              <>
                <QrScanner onCode={onScanned} onError={onScanError} />
                <Button variant="ghost" size="sm" onClick={() => setScanning(false)}>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Stop camera
                </Button>
              </>
            ) : (
              <Button
                variant="secondary"
                onClick={() => {
                  setFeedback(null);
                  setScanning(true);
                }}
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                Scan with camera
              </Button>
            )}
          </div>

          <div className="mt-3">
            <Field
              label="Check-in code"
              value={token}
              onChange={(e) => setToken(e.target.value.replace(/[\s-]/g, "").toLowerCase())}
              placeholder="6-digit or 16-character code"
              inputMode="text"
              autoCapitalize="off"
              autoComplete="off"
              spellCheck={false}
              error={
                token.length > 0 && !tokenValidShape
                  ? "Enter the 6-digit code, or the longer code from the QR."
                  : undefined
              }
            />
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <Button variant="ghost" size="sm" onClick={pasteCode}>
                <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
                Paste code
              </Button>
              <span className="text-xs text-muted-foreground">
                A pasted QR link works too — the code is picked out of it.
              </span>
            </div>
          </div>

          <div className="mt-6">
            <Button onClick={() => submit()} disabled={checkIn.isPending} className="w-full sm:w-auto">
              {checkIn.isPending ? "Checking in…" : "Check in"}
            </Button>
          </div>
        </Surface>
      </div>

      {/* Accessible result region: announced without stealing focus. */}
      {feedback && (
        <p
          role={feedback.tone === "err" ? "alert" : "status"}
          aria-live={feedback.tone === "err" ? "assertive" : "polite"}
          className={cn(
            "rounded-lg border px-3 py-2 text-sm",
            feedback.tone === "ok" && "border-primary/30 bg-accent text-accent-foreground",
            feedback.tone === "info" && "border-border bg-surface-2 text-muted-foreground",
            feedback.tone === "err" &&
              "border-destructive/30 bg-destructive/[0.08] text-destructive",
          )}
        >
          {feedback.text}
        </p>
      )}
    </div>
  );
}
