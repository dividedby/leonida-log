import Link from "next/link";
import styles from "./NavRow.module.css";

/**
 * A full-width row linking to an area's sheet: the name, the count of what's
 * left (none at 0) and a chevron. Regions, districts and towns on the area
 * sheets use it; the chevron is CSS-only, so it isn't announced.
 */
export function NavRow({
  href,
  name,
  badge,
}: {
  href: string;
  name: string;
  /** Unticked rows on the linked sheet. */
  badge: number;
}) {
  return (
    <Link
      className={styles.row}
      href={href}
      aria-label={badge > 0 ? `${name}, ${badge} to do` : name}
    >
      <span className={styles.name}>{name}</span>
      {badge > 0 ? <span className={styles.badge}>{badge}</span> : null}
    </Link>
  );
}
