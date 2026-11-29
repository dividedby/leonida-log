import styles from "./StatRule.module.css";

/**
 * A Stat rule line: the stat in bold, then the rule in muted text. Plain text,
 * no checkbox. A `line` that opens with its stat's name keeps that word once,
 * in bold, and shows the rest muted; any other line follows the bold stat whole.
 */
export function StatRule({ stat, line }: { stat: string; line: string }) {
  const rest = line.startsWith(stat)
    ? line.slice(stat.length).trimStart()
    : line;
  return (
    <p className={styles.rule}>
      <b>{stat}</b> <span className={styles.text}>{rest}</span>
    </p>
  );
}
