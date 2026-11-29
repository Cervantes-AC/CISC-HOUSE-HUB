import type { CSSProperties } from "react";
import { houseBrand } from "./branding";

/** A house-coloured diamond and the name: never colour alone. */
export function HouseBadge({ name, colorHex }: { name: string; colorHex?: string | null }) {
  const color = colorHex ?? houseBrand(name)?.color ?? "var(--primary)";

  return (
    <span className="house-badge" style={{ "--badge": color } as CSSProperties}>
      {name}
    </span>
  );
}
