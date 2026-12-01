import styles from "./PoiSpoiler.module.css";

/**
 * The easter-egg spoiler bar (ADR 0018): a closed `<details>` whose summary is
 * a solid bar reading "Easter egg" with "Tap to reveal" under it. Opening it
 * shows the POI's name and description. Pure HTML and CSS: no client code and
 * nothing stored. The name is in the markup either way, so this is a courtesy,
 * not a gate. A ChecklistRow takes it as its `spoiler`.
 */
export function PoiSpoiler({
  name,
  description,
}: {
  name: string;
  description?: string;
}) {
  return (
    <details className={styles.spoiler}>
      <summary className={styles.bar}>
        <span className={styles.kind}>Easter egg</span>
        <span className={styles.hint}>Tap to reveal</span>
      </summary>
      <div className={styles.revealed}>
        <p className={styles.name}>{name}</p>
        {description ? (
          <p className={styles.description}>{description}</p>
        ) : null}
      </div>
    </details>
  );
}
