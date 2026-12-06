import type { ReactNode } from "react";
import styles from "./TrainingPlaceRow.module.css";

/**
 * A place to train: plain text, no checkbox and no chevron (a place is never
 * ticked and has no detail page). Search reuses it for a reached story mission
 * (a title and its one-line description), which has neither as well. The
 * name, then `tag`, its area, inline as muted text as on a ChecklistRow. `detail` ("Strength · Free") and `chips`
 * sit on the line under it, where a ChecklistRow keeps its chips; with
 * neither, there is no such line (a safehouse has no detail).
 */
export function TrainingPlaceRow({
  name,
  tag,
  detail,
  chips,
}: {
  name: string;
  tag?: string;
  detail?: string;
  chips?: ReactNode;
}) {
  return (
    <div className={styles.row}>
      <p className={styles.name}>
        {name}
        {tag ? (
          <span className={styles.tag}>
            {" "}
            <span className={styles.tagText}>
              <span aria-hidden="true">·</span> {tag}
            </span>
          </span>
        ) : null}
      </p>
      {detail || chips ? (
        <p className={styles.meta}>
          {detail ? <span className={styles.detail}>{detail}</span> : null}
          {chips}
        </p>
      ) : null}
    </div>
  );
}
