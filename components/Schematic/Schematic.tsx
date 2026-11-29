import Link from "next/link";
import type { MapCounty, MapRegion } from "@/lib/map";
import {
  areaLabel,
  badgeBelow,
  ShapeBadge,
  ShapeName,
  type Point,
} from "./parts";
import styles from "./Schematic.module.css";

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Shape {
  /** Test-only: pins the shape to its area in areas.yaml. Never rendered. */
  slug: string;
  d: string;
  /** Name anchor; the badge sits 13 units below its last line unless `badge` says. */
  label: Point;
  /** Break the name onto two lines after this many words. */
  breakAfter?: number;
  badge?: Point;
  /** A transparent rect so a scattered shape is one tap target. */
  hit?: Rect;
}

/**
 * Hand-drawn coastline, not to scale and not traced from any map: the shapes
 * are our own schematic, drawn from the design reference's original sketch.
 * One shape per region, indexed by `MapRegion.index`, which is the region's
 * position among the regions in areas.yaml; a new region goes at the end of
 * both lists.
 */
const SHAPES: Shape[] = [
  {
    slug: "vice-city",
    d: "M168 114 L218 112 L212 176 L186 204 L158 188 Z",
    label: { x: 190, y: 150 },
  },
  {
    slug: "leonida-keys",
    d: "M150 220c4-3 10-3 12 0s-2 6-8 6-7-3-4-6z M126 230c5-3 13-3 15 0s-3 6-10 6-9-3-5-6z M100 240c6-3 15-3 17 0s-3 7-11 7-10-4-6-7z M74 251c6-3 14-3 16 0s-3 6-10 6-10-3-6-6z M52 262c5-2 11-2 13 0s-2 5-8 5-8-2-5-5z",
    label: { x: 112, y: 270 },
    badge: { x: 164, y: 240 },
    hit: { x: 40, y: 212, width: 132, height: 62 },
  },
  {
    slug: "grassrivers",
    d: "M58 136 L104 128 L106 116 L168 114 L158 188 L112 198 L80 168 Z",
    label: { x: 120, y: 154 },
  },
  {
    slug: "port-gellhorn",
    d: "M34 64 L72 62 L110 60 L104 128 L58 136 L26 98 Z",
    label: { x: 68, y: 100 },
  },
  {
    slug: "ambrosia",
    d: "M110 60 L224 56 L218 112 L106 116 Z",
    label: { x: 164, y: 92 },
  },
  {
    // "Mount Kalaga National Park" is wider than the shape on one line.
    slug: "mount-kalaga",
    d: "M62 16 L140 12 L138 60 L72 62 Z",
    label: { x: 104, y: 30 },
    breakAfter: 2,
    badge: { x: 104, y: 51 },
  },
];

/** The area slug each region shape stands for, in order; for the test only. */
export const SHAPE_SLUGS = SHAPES.map((s) => s.slug);

/** Land with no region on it: Leonard County, the west strip, Capri, Hamlet. */
const LAND = [
  "M40 16 L62 16 L72 62 L34 64 Z",
  "M140 12 L206 8 L224 56 L138 60 Z",
  "M30 142 L54 140 L50 160 L32 162 Z",
  "M160 192 L186 206 L174 214 L152 204 Z",
];

interface CountyShape {
  /** The county's slug, which is how a `MapCounty` finds its shape. */
  slug: string;
  /** Dashed border: decorative, drawn whether or not the county is reached. */
  border: string;
  label: Point;
  /** Read upward, for a narrow strip of land. */
  vertical?: boolean;
  /** The link's tap target, at least 36 units (44px at 375px). */
  hit: Rect;
}

/**
 * One border and label per county, keyed by slug and kept in areas.yaml order.
 * A county has no `index` in the view model, so a county the table doesn't
 * know is left without a label (a test pins this list to areas.yaml).
 */
const COUNTIES: CountyShape[] = [
  {
    slug: "kelly-county",
    border:
      "M34 64 L138 60 L224 56 L218 112 L106 116 L104 128 L58 136 L26 98 Z",
    label: { x: 150, y: 72 },
    hit: { x: 128, y: 48, width: 44, height: 36 },
  },
  {
    slug: "vice-dale-county",
    border: "M168 114 L218 112 L230 192 L190 220 L150 204 L158 188 Z",
    label: { x: 192, y: 133 },
    hit: { x: 172, y: 106, width: 44, height: 36 },
  },
  {
    slug: "mariana-county",
    border:
      "M26 140 L58 136 L104 128 L106 116 L168 114 L158 188 L112 198 L80 168 L48 166 Z M44 210 L176 210 L176 272 L44 272 Z",
    label: { x: 132, y: 184 },
    hit: { x: 110, y: 176, width: 44, height: 36 },
  },
  {
    slug: "lummox-county",
    border: "M34 64 L40 16 L140 12 L138 60 Z",
    label: { x: 54, y: 40 },
    vertical: true,
    hit: { x: 33, y: 22, width: 36, height: 36 },
  },
  {
    slug: "leonard-county",
    border: "M140 12 L206 8 L224 56 L138 60 Z",
    label: { x: 182, y: 36 },
    hit: { x: 160, y: 18, width: 44, height: 36 },
  },
];

/** The area slug each county shape stands for, in order; for the test only. */
export const COUNTY_SLUGS = COUNTIES.map((c) => c.slug);

function Region({ region, shape }: { region: MapRegion; shape: Shape }) {
  if (!region.reached) {
    // An unreached region is a bare shape: no name, link, count or title.
    return <path className={styles.unreached} d={shape.d} aria-hidden="true" />;
  }
  const badge = shape.badge ?? badgeBelow(shape.label, shape.breakAfter);
  return (
    <Link
      className={styles.link}
      href={region.href}
      aria-label={areaLabel(region.name, region.badge)}
    >
      {shape.hit ? <rect className={styles.hit} {...shape.hit} /> : null}
      <path className={styles.region} d={shape.d} />
      <ShapeName
        name={region.name}
        at={shape.label}
        breakAfter={shape.breakAfter}
      />
      {region.badge > 0 ? (
        <ShapeBadge at={badge} count={region.badge} r={8} />
      ) : null}
    </Link>
  );
}

function CountyLabel({
  county,
  shape,
}: {
  county: MapCounty;
  shape: CountyShape;
}) {
  const { x, y } = shape.label;
  return (
    <Link
      className={styles.countyLink}
      href={county.href}
      aria-label={county.name}
    >
      <rect className={styles.hit} {...shape.hit} rx={3} />
      <text
        className={styles.county}
        x={x}
        y={y}
        textAnchor="middle"
        transform={shape.vertical ? `rotate(-90 ${x} ${y})` : undefined}
      >
        {county.name.replace(" County", "")}
      </text>
    </Link>
  );
}

/**
 * The Map screen's schematic: land, one shape per region in the order of
 * `regions`, dashed county borders and a name on each county's land. A reached
 * region is a link to its sheet with its name and a count of what's left; a
 * reached county is a name link with no count; an unreached region is a plain
 * shape that says nothing about it (ADR 0010, ADR 0011). Counties are visible
 * from the prologue, so `counties` lists all of them; the borders are
 * decoration and carry no text.
 */
export function Schematic({
  counties,
  regions,
}: {
  counties: MapCounty[];
  regions: MapRegion[];
}) {
  return (
    <svg
      className={styles.schem}
      viewBox="-14 -10 270 292"
      role="group"
      aria-label="Map of Leonida"
    >
      <rect
        className={styles.sea}
        x="-14"
        y="-10"
        width="270"
        height="292"
        rx="12"
      />
      <g aria-hidden="true">
        {LAND.map((d) => (
          <path key={d} className={styles.land} d={d} />
        ))}
      </g>
      {regions.map((region) => {
        const shape = SHAPES[region.index];
        if (!shape) {
          throw new Error(`No schematic shape for region ${region.index}`);
        }
        return <Region key={region.index} region={region} shape={shape} />;
      })}
      <g aria-hidden="true">
        {COUNTIES.map((c) => (
          <path key={c.slug} className={styles.border} d={c.border} />
        ))}
      </g>
      {counties.map((county) => {
        const shape = COUNTIES.find((c) => county.href === `/map/${c.slug}`);
        return shape ? (
          <CountyLabel key={county.href} county={county} shape={shape} />
        ) : null;
      })}
    </svg>
  );
}
