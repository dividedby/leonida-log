import Link from "next/link";
import styles from "./NavRow.module.css";

/**
 * A full-width row linking to another screen: the name, an optional muted
 * subtitle, the count of what's left (none at 0) and a chevron. Regions,
 * districts and towns on the area sheets use it, and More's Collections row
 * with its "N of M sets at 100%" subtitle; the chevron is CSS-only, so it isn't
 * announced.
 */
export function NavRow({
  href,
  name,
  badge,
  subtitle,
}: {
  href: string;
  name: string;
  /** Unticked rows on the linked sheet. */
  badge: number;
  /** Muted text beside the name, read after it. */
  subtitle?: string;
}) {
  const label = [name, subtitle, badge > 0 ? `${badge} to do` : undefined]
    .filter(Boolean)
    .join(", ");
  return (
    <Link className={styles.row} href={href} aria-label={label}>
      <span className={styles.name}>{name}</span>
      {subtitle ? <small className={styles.subtitle}>{subtitle}</small> : null}
      {badge > 0 ? <span className={styles.badge}>{badge}</span> : null}
    </Link>
  );
}
