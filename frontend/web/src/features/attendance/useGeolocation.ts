import { useCallback, useState } from "react";

/**
 * One-shot device location capture for QR check-in.
 *
 * The web client never computes attendance — it only reads a coordinate to hand
 * to /v1/attendance/verify, where Laravel decides the geofence. This hook keeps
 * the permission and failure states visible so the UI can explain why a check-in
 * could not proceed instead of silently submitting an empty location.
 */

export interface Position {
  latitude: number;
  longitude: number;
  accuracy: number | null;
}

type Status = "idle" | "requesting" | "ready" | "denied" | "unavailable" | "error";

interface GeolocationState {
  status: Status;
  position: Position | null;
  message: string;
}

const MESSAGES: Record<Status, string> = {
  idle: "Location not shared yet.",
  requesting: "Getting your location…",
  ready: "Location captured.",
  denied: "Location permission was blocked. Allow it in your browser to check in.",
  unavailable: "This browser can't share a location. Check in from a device with GPS.",
  error: "We couldn't read your location. Move to an open area and try again.",
};

export function useGeolocation() {
  const [state, setState] = useState<GeolocationState>({
    status: "idle",
    position: null,
    message: MESSAGES.idle,
  });

  const request = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setState({ status: "unavailable", position: null, message: MESSAGES.unavailable });
      return;
    }

    setState({ status: "requesting", position: null, message: MESSAGES.requesting });

    navigator.geolocation.getCurrentPosition(
      (coords) => {
        setState({
          status: "ready",
          position: {
            latitude: coords.coords.latitude,
            longitude: coords.coords.longitude,
            accuracy: typeof coords.coords.accuracy === "number" ? coords.coords.accuracy : null,
          },
          message: MESSAGES.ready,
        });
      },
      (err) => {
        const status: Status = err.code === err.PERMISSION_DENIED ? "denied" : "error";
        setState({ status, position: null, message: MESSAGES[status] });
      },
      // Check-in is distance-sensitive: prefer accuracy over speed, but never hang.
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 0 },
    );
  }, []);

  return { ...state, request };
}
