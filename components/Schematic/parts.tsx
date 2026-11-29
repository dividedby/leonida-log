import styles from "./Schematic.module.css";

export interface Point {
  x: number;
  y: number;
}

/** Line spacing of a wrapped name, in viewBox units (the name is 9.5px). */
const LINE_HEIGHT = 10;

/**
 * An area's name on its shape. `breakAfter` wraps it onto two lines after that
 * many words ("Downtown" / "Vice City"); `vertical` rotates it to read upward
 * (a narrow strip); `small` drops the size a step for a narrow shape. The
 * accessible name is the link's aria-label, never this.
 */
export function ShapeName({
  name,
  at,
  breakAfter,
  vertical,
  small,
}: {
  name: string;
  at: Point;
  breakAfter?: number;
  vertical?: boolean;
  small?: boolean;
}) {
  const words = name.split(" ");
  const lines =
    breakAfter === undefined
      ? [name]
      : [
          words.slice(0, breakAfter).join(" "),
          words.slice(breakAfter).join(" "),
        ];
  return (
    <text
      className={small ? `${styles.name} ${styles.nameSmall}` : styles.name}
      x={at.x}
      y={at.y}
      textAnchor="middle"
      transform={vertical ? `rotate(-90 ${at.x} ${at.y})` : undefined}
    >
      {lines.length === 1
        ? name
        : lines.map((line, i) => (
            <tspan key={line} x={at.x} dy={i === 0 ? 0 : LINE_HEIGHT}>
              {line}
            </tspan>
          ))}
    </text>
  );
}

/** Where a name's badge sits by default: 13 units under its last line. */
export function badgeBelow(at: Point, breakAfter?: number): Point {
  return {
    x: at.x,
    y: at.y + 13 + (breakAfter === undefined ? 0 : LINE_HEIGHT),
  };
}

/** A pink count pill; the caller leaves it out at zero. */
export function ShapeBadge({
  at,
  count,
  r,
}: {
  at: Point;
  count: number;
  r: number;
}) {
  return (
    <>
      <circle className={styles.badge} cx={at.x} cy={at.y} r={r} />
      <text
        className={styles.badgeText}
        x={at.x}
        y={at.y + 3.2}
        textAnchor="middle"
      >
        {count}
      </text>
    </>
  );
}

/** The link label: the name, then the count of what's left when there is one. */
export function areaLabel(name: string, badge: number): string {
  return badge > 0 ? `${name}, ${badge} to do` : name;
}
