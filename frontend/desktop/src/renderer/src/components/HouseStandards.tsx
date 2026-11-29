import type { CSSProperties } from "react";
import type { DesktopRanking } from "../../../shared/api";
import { bannerRatio, placeLabel } from "../../../shared/standings";
import { houseBrand } from "./branding";

/** The house standards, as on web: banner length is proportional to points. */
export function HouseStandards({ rows }: { rows: DesktopRanking[] }) {
  return (
    <div className="standards-frame">
      <div className="standards-rail" aria-hidden="true" />
      <ul className="standards" aria-label="House standings">
        {rows.map((row) => {
          const brand = houseBrand(row.name);
          const style = {
            "--ratio": bannerRatio(row.total_points, rows),
            "--cloth": brand?.color ?? "var(--primary)",
            "--trim": brand?.accent ?? "var(--cisc-yellow)",
          } as CSSProperties;

          return (
            <li key={row.house_id} className="standard" style={style}>
              {brand && (
                <span className="standard-plate">
                  <img src={brand.crest} alt={brand.crestAlt} width={72} height={72} />
                </span>
              )}
              <span className="standard-name">{row.name}</span>
              <span className="standard-points">{row.total_points}</span>
              <span className="standard-place">{placeLabel(row, rows)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
