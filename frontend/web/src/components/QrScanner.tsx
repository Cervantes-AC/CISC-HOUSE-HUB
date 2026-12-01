import { useEffect, useRef } from "react";

type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

/** Plain-language reason for a camera failure. */
function describeCameraError(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "Camera access was refused. Allow it in your browser's site settings, or type the code instead.";
  if (name === "NotFoundError" || name === "OverconstrainedError")
    return "No camera was found on this device. Type the code instead.";
  if (name === "NotReadableError")
    return "The camera is busy in another app. Close it and try again.";
  return "The camera could not be started. Type the code instead.";
}

/**
 * Opens the camera and reports the first QR code it reads, then stops.
 * Uses the browser's own QR reader where there is one (Chrome and Edge on
 * Android and macOS); everywhere else the small jsQR reader is loaded on demand.
 * The camera needs HTTPS (or localhost).
 */
export function QrScanner({
  onCode,
  onError,
}: {
  onCode: (text: string) => void;
  onError: (message: string) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  // The callbacks change on every render of the page; the camera must not restart.
  const callbacks = useRef({ onCode, onError });
  callbacks.current = { onCode, onError };

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer = 0;
    const stop = () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        callbacks.current.onError(
          "This page can't use the camera here (it needs HTTPS). Type the code instead.",
        );
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        const el = video.current;
        if (stopped || !el) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        el.srcObject = stream;
        await el.play();

        const Native = (window as unknown as { BarcodeDetector?: new (o: object) => Detector })
          .BarcodeDetector;
        const detector = Native ? new Native({ formats: ["qr_code"] }) : null;
        const jsQR = detector ? null : (await import("jsqr")).default;
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });

        const tick = async () => {
          if (stopped) return;
          let text: string | null = null;
          if (el.videoWidth > 0) {
            if (detector) {
              text = (await detector.detect(el))[0]?.rawValue ?? null;
            } else if (ctx && jsQR) {
              // A smaller picture reads just as well and keeps weak phones smooth.
              const scale = Math.min(1, 640 / el.videoWidth);
              canvas.width = Math.round(el.videoWidth * scale);
              canvas.height = Math.round(el.videoHeight * scale);
              ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
              const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
              text = jsQR(image.data, image.width, image.height)?.data ?? null;
            }
          }
          if (text) {
            stop();
            callbacks.current.onCode(text);
            return;
          }
          timer = window.setTimeout(tick, 200);
        };
        void tick();
      } catch (error) {
        stop();
        callbacks.current.onError(describeCameraError(error));
      }
    })();

    return stop;
  }, []);

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-black">
      <video
        ref={video}
        className="aspect-square w-full object-cover"
        playsInline
        muted
        aria-label="Camera view for scanning the venue QR code"
      />
    </div>
  );
}
