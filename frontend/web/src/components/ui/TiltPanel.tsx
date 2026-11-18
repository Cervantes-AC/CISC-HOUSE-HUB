import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

interface TiltPanelProps {
  children: ReactNode;
  className?: string;
  /** Maximum rotation in degrees. Keep it under ~10° or text starts to swim. */
  intensity?: number;
}

/**
 * CSS 3D tilt: the cheapest convincing "depth" available — no WebGL, no
 * canvas, no extra render loop. Pointer-driven, so it degrades to a static
 * panel on touch devices and under `prefers-reduced-motion`.
 */
export function TiltPanel({ children, className, intensity = 7 }: TiltPanelProps) {
  const reduced = useReducedMotion();
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const frame = useRef<number | null>(null);

  function handleMove(event: PointerEvent<HTMLDivElement>) {
    if (reduced || event.pointerType === "touch") return;

    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;

    // Coalesce pointer events into one frame of work.
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      setTilt({ x: -py * intensity, y: px * intensity });
    });
  }

  function reset() {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    setTilt({ x: 0, y: 0 });
  }

  return (
    <div
      className={cn(
        "transition-transform duration-300 ease-quint will-change-transform",
        "motion-reduce:transition-none",
        className,
      )}
      style={{
        transform: `perspective(1000px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
        transformStyle: "preserve-3d",
      }}
      onPointerMove={handleMove}
      onPointerLeave={reset}
      onPointerCancel={reset}
    >
      {children}
    </div>
  );
}
