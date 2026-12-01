import { useId } from "react";
import styles from "./StakesBlock.module.css";

/**
 * The Romance screen's one warning: Gulf teal like the ExitSign, with a badge
 * ("Before Sunset"), an Anton heading and the lines. Takes its text from the
 * view; the badge may name only the block's own before_gate (ADR 0019).
 */
export function StakesBlock({
  badge,
  heading,
  lines,
}: {
  badge: string;
  heading: string;
  lines: string[];
}) {
  const headingId = useId();
  return (
    <section className={styles.stakes} aria-labelledby={headingId}>
      <span className={styles.badge}>{badge}</span>
      <h2 id={headingId} className={styles.heading}>
        {heading}
      </h2>
      {lines.map((line) => (
        <p key={line} className={styles.line}>
          {line}
        </p>
      ))}
    </section>
  );
}
