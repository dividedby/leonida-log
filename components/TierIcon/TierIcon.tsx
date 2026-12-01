import styles from "./TierIcon.module.css";

const TIER_CLASS = {
  1: styles.t1,
  2: styles.t2,
  3: styles.t3,
  4: styles.t4,
  5: styles.t5,
} as const;

/**
 * A criminal profile tier's icon: a smiling-devil emoji tinted per tier (light
 * yellow, orange, red, the plain purple with a crack for Psycho, dark grey for
 * Irredeemable). A stand-in close to the game's icons, never the game's art.
 * Decorative: the tier name next to it carries the meaning.
 */
export function TierIcon({ tier }: { tier: 1 | 2 | 3 | 4 | 5 }) {
  return (
    <span className={`${styles.icon} ${TIER_CLASS[tier]}`} aria-hidden="true">
      {"\u{1F608}"}
    </span>
  );
}
