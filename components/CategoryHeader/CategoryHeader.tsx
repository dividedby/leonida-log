import { formatCount } from "@/lib/progress";
import styles from "./CategoryHeader.module.css";

/**
 * A group title with its count: "done/total" for a checklist category, or a
 * plain `count` for a list of links (Regions, Districts, Towns). With neither
 * it is the title alone (a group of plain text, such as How stats rise).
 */
export function CategoryHeader({
  title,
  ...counts
}: { title: string } & (
  | { done: number; total: number; count?: never }
  | { count: number; done?: never; total?: never }
  | { done?: never; total?: never; count?: never }
)) {
  return (
    <div className={styles.header}>
      <h2 className={styles.title}>{title}</h2>
      {counts.count !== undefined ? (
        <span className={styles.count}>{counts.count}</span>
      ) : counts.done !== undefined ? (
        <span className={styles.count}>
          {formatCount(counts.done, counts.total)}
        </span>
      ) : null}
    </div>
  );
}
