import type { CSSProperties } from "react";
import type { RankingRow } from "@/lib/api-types";
import { houseBrand } from "@/lib/branding";
import { bannerRatio, placeLabel } from "@/lib/standings";

interface HouseStandardsProps {
  rows: RankingRow[];
  /** Active members by house id, for viewers who may read the membership report. */
  members?: Record<number, number>;
}

/**
 * The house standards: one hanging banner per house, its length proportional to
 * its points. Styles are the `.standards` rules in index.css.
 */
export function HouseStandards({ rows, members }: HouseStandardsProps) {
  return (
    <div className="standards-frame">
      <div className="standards-rail" aria-hidden="true" />
      <ul className="standards" aria-label="House standings">
        {rows.map((row) => {
          const brand = houseBrand(row.name);
          const count = members?.[row.house_id];
          const style = {
            "--ratio": bannerRatio(row.total_points, rows),
            "--cloth": brand?.colorVar ?? "var(--primary)",
            "--trim": brand?.accentVar ?? "var(--cisc-yellow)",
          } as CSSProperties;

          return (
            <li key={row.house_id} className="standard" style={style}>
              {brand && (
                <span className="standard-plate">
                  <img src={brand.crestCutout} alt={brand.crestAlt} width={88} height={88} />
                </span>
              )}
              <span className="standard-name">{row.name}</span>
              <span className="standard-points">{row.total_points}</span>
              <span className="standard-place">
                {placeLabel(row, rows)}
                {count === undefined ? "" : `, ${count} ${count === 1 ? "member" : "members"}`}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
