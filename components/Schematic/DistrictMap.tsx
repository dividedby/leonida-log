import Link from "next/link";
import type { DistrictShape } from "@/lib/map";
import {
  areaLabel,
  badgeBelow,
  ShapeBadge,
  ShapeName,
  type Point,
} from "./parts";
import styles from "./Schematic.module.css";

interface Shape {
  /** Test-only: pins the shape to its district in areas.yaml. Never rendered. */
  slug: string;
  d: string;
  label: Point;
  /** Break the name onto two lines after this many words. */
  breakAfter?: number;
  /** Read upward, for a narrow strip. */
  vertical?: boolean;
  /** A step smaller than the other names. */
  small?: boolean;
  badge?: Point;
  /** A transparent rect that widens a narrow shape to a 44px tap target. */
  hit?: { x: number; y: number; width: number; height: number };
}

/** The region this drawing is for: `DISTRICT_MAP_REGIONS` in lib/map.ts. */
export const DISTRICT_MAP_REGION = "vice-city";

/**
 * Vice City's districts, hand-drawn like the Leonida map: not to scale and
 * not traced from any map. One shape per district, indexed by
 * `DistrictShape.index`, which is the district's position among the region's
 * districts in areas.yaml. That is not the order of the design reference's
 * sketch, so each entry names its slug and a test pins the list.
 */
const SHAPES: Shape[] = [
  {
    slug: "bayside",
    d: "M92 110 L150 104 L190 104 L188 160 L96 168 Z",
    label: { x: 138, y: 138 },
  },
  {
    slug: "la-perle",
    d: "M20 116 L92 110 L96 168 L26 176 Z",
    label: { x: 58, y: 144 },
  },
  {
    slug: "salton",
    d: "M84 10 L146 12 L146 56 L88 58 Z",
    label: { x: 116, y: 36 },
  },
  {
    slug: "stockyard",
    d: "M16 64 L88 58 L92 110 L20 116 Z",
    label: { x: 54, y: 88 },
  },
  {
    slug: "rockridge",
    d: "M14 14 L84 10 L88 58 L16 64 Z",
    label: { x: 50, y: 38 },
  },
  {
    slug: "little-cuba",
    d: "M88 58 L146 56 L150 104 L92 110 Z",
    label: { x: 120, y: 84 },
  },
  {
    // Too narrow for the full name on one line.
    slug: "downtown-vice-city",
    d: "M146 12 L186 16 L190 104 L150 104 L146 56 Z",
    label: { x: 167, y: 56 },
    breakAfter: 1,
    small: true,
  },
  {
    slug: "vice-beach",
    d: "M204 18 L222 16 L230 178 L212 184 Z",
    label: { x: 217, y: 100 },
    vertical: true,
    badge: { x: 217, y: 140 },
    hit: { x: 200, y: 14, width: 34, height: 174 },
  },
];

/** The district slug each shape stands for, in order; for the test only. */
export const DISTRICT_SHAPE_SLUGS = SHAPES.map((s) => s.slug);

function District({
  district,
  shape,
}: {
  district: DistrictShape;
  shape: Shape;
}) {
  if (!district.reached) {
    // An unreached district is a bare shape: no name, link, count or title.
    return <path className={styles.unreached} d={shape.d} aria-hidden="true" />;
  }
  const badge = shape.badge ?? badgeBelow(shape.label, shape.breakAfter);
  return (
    <Link
      className={styles.link}
      href={district.href}
      aria-label={areaLabel(district.name, district.badge)}
    >
      {shape.hit ? <rect className={styles.hit} {...shape.hit} /> : null}
      <path className={styles.region} d={shape.d} />
      <ShapeName
        name={district.name}
        at={shape.label}
        breakAfter={shape.breakAfter}
        vertical={shape.vertical}
        small={shape.small}
      />
      {district.badge > 0 ? (
        <ShapeBadge at={badge} count={district.badge} r={7.5} />
      ) : null}
    </Link>
  );
}

/**
 * The district map on a region's sheet (Vice City): one shape per district in
 * the order of `shapes`. A reached district is a link with its name and a count
 * of what's left; an unreached one is a plain shape that says nothing about it
 * (ADR 0011).
 */
export function DistrictMap({
  name,
  shapes,
}: {
  name: string;
  shapes: DistrictShape[];
}) {
  return (
    <svg
      className={styles.schem}
      viewBox="0 0 244 192"
      role="group"
      aria-label={`Map of ${name}`}
    >
      <rect className={styles.sea} width="244" height="192" rx="10" />
      <path
        className={styles.water}
        d="M182 12 L204 14 L212 186 L186 186 Z"
        aria-hidden="true"
      />
      {shapes.map((district) => {
        const shape = SHAPES[district.index];
        if (!shape) {
          throw new Error(`No district shape for index ${district.index}`);
        }
        return (
          <District key={district.index} district={district} shape={shape} />
        );
      })}
    </svg>
  );
}
