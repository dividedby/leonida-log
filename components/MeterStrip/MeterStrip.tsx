import type { CSSProperties } from "react";
import styles from "./MeterStrip.module.css";

/**
 * A compact strip of the relationship levels, shading from the rule colour
 * up to pink, each with its number and name under the bar. Guidance only: no
 * level is marked as the player's, since nothing is stored (ADR 0019).
 */
export function MeterStrip({
  levels,
}: {
  levels: { level: number; label: string }[];
}) {
  return (
    <ol className={styles.strip}>
      {levels.map(({ level, label }) => (
        <li
          key={level}
          className={styles.segment}
          style={{ "--l": level } as CSSProperties}
        >
          <b className={styles.number}>{level}</b>
          {label}
        </li>
      ))}
    </ol>
  );
}
