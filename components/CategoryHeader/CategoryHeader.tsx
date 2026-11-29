import { formatCount } from "@/lib/progress";
import styles from "./CategoryHeader.module.css";

/**
 * A group title with its count: "done/total" for a checklist category, or a
 * plain `count` for a list of links (Regions, Districts, Towns).
 */
export function CategoryHeader({
  title,
  ...counts
}: { title: string } & ({ done: number; total: number } | { count: number })) {
  return (
    <div className={styles.header}>
      <h2 className={styles.title}>{title}</h2>
      <span className={styles.count}>
        {"count" in counts
          ? counts.count
          : formatCount(counts.done, counts.total)}
      </span>
    </div>
  );
}
