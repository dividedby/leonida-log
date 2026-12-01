import {
  checklistView,
  filterSection,
  section,
  type ChecklistSection,
} from "./checklist";
import type { Area, CuratedData } from "./curated";
import { isAreaVisible, missionTitle, nextGate } from "./gates";

/**
 * View models for the Map screen and the area sheets (ADR 0010, ADR 0011).
 * Pages only render them. All are built on the rows of `checklistView`'s
 * sections (all but "No longer available"), so counts, chips and ticks match
 * the checklist.
 *
 * A row sits in exactly one area (`row.area`), and every sheet and badge counts
 * the rows whose area is in the sheet's placed set, so nothing is counted
 * twice. A region's set is the region and its districts; a county's is the
 * county and its county-parented districts (its towns), never its regions; a
 * district's is itself. A badge is the `left` (unticked rows) of that sheet,
 * and a county has none.
 *
 * An unreached region is identified only by its `index`: its position among
 * the regions (`kind` "region"; counties and districts don't count) in
 * areas.yaml file order. It carries no name, slug or href, and no count of any
 * kind, so the map can't say where hidden content is. The schematic draws one
 * shape per region in that order, so a new region goes at the end of the
 * regions in areas.yaml, never in the middle. A district drawing (the district
 * map) works the same way, one shape per district of the region in file order.
 * An unreached county, region link or district link is left out of a list
 * instead: a list has no shape to draw. An area is shown only when it and its
 * parent are visible.
 */

export type MapRegion =
  | {
      reached: true;
      index: number;
      name: string;
      href: string;
      /** Unticked rows on the region's sheet, districts included. */
      badge: number;
    }
  | { reached: false; index: number };

/** A reached county's label and link: no count, and no entry for an unreached one. */
export interface MapCounty {
  name: string;
  href: string;
}

export interface MapView {
  header: {
    /** "Before <next gate>"; absent after the last gate. */
    eyebrow?: string;
    title: "Map";
  };
  counties: MapCounty[];
  regions: MapRegion[];
  /** Rows with no area; null when there are none. */
  anywhere: ChecklistSection | null;
}

/** A reached area on a sheet: a row linking to its own sheet. Unreached ones aren't listed. */
export interface SheetLink {
  name: string;
  href: string;
  /** Unticked rows on that area's sheet. */
  badge: number;
}

/** One shape of a district drawing, in the region's district file order. */
export type DistrictShape =
  | {
      reached: true;
      index: number;
      name: string;
      href: string;
      badge: number;
    }
  | { reached: false; index: number };

interface SheetBase {
  header: {
    name: string;
    /** Unticked rows shown; the area's badge. */
    left: number;
    done: number;
    total: number;
    /** "N to do here", "All done here" or, with no rows, "Nothing here yet". */
    subtitle: string;
  };
  /** The checklist's grouping and order, empty sections dropped. */
  sections: ChecklistSection[];
  /** Where "Back" goes: the map, or a district's parent. */
  back: { href: string; label: string };
  /**
   * The parent area's name (a region's county, a district's region or county);
   * absent for a county. For the sheet's "Map · <parent>" eyebrow. A sheet is
   * only built for a shown area, so its parent is shown too.
   */
  parent?: string;
}

export type AreaSheet =
  | (SheetBase & {
      kind: "region";
      /** Reached districts, in areas.yaml order. */
      districts: SheetLink[];
      /** Every district of a region in DISTRICT_MAP_REGIONS, reached or not. */
      districtMap?: DistrictShape[];
    })
  | (SheetBase & {
      kind: "county";
      /** Reached regions. */
      regions: SheetLink[];
      /** Reached county-parented districts (Capri, Millport, Hamlet). */
      towns: SheetLink[];
    })
  | (SheetBase & { kind: "district" });

/**
 * The regions that have a district drawing. `DistrictMap`
 * (components/Schematic) must match this list and the districts' file order in
 * areas.yaml: one hand-made shape per district index, pinned by its test.
 */
export const DISTRICT_MAP_REGIONS: readonly string[] = ["vice-city"];

/** The checklist's sections without the closed, unticked rows. */
export function mapSections(
  data: CuratedData,
  current: string,
  checks: Set<string>,
): ChecklistSection[] {
  return checklistView(data, current, checks).sections.filter(
    (s) => s.key !== "gone",
  );
}

/**
 * Visible, and so is every ancestor. The schema already keeps a child from
 * being visible before its parent; this is defence in depth, so a link never
 * points at a sheet that would 404.
 */
function isShown(data: CuratedData, area: Area, current: string): boolean {
  if (!isAreaVisible(data, area, current)) return false;
  const parent =
    area.parent === undefined
      ? undefined
      : data.areas.find((a) => a.slug === area.parent);
  return parent === undefined || isShown(data, parent, current);
}

/** The shown children of `parent` of one kind, in areas.yaml order. */
function shownChildren(
  data: CuratedData,
  current: string,
  parent: Area,
  kind: Area["kind"],
): Area[] {
  return data.areas.filter(
    (a) =>
      a.kind === kind && a.parent === parent.slug && isShown(data, a, current),
  );
}

/** The slugs whose rows (and Places) the area's sheet holds. */
export function placedSet(data: CuratedData, area: Area): Set<string> {
  if (area.kind === "district") return new Set([area.slug]);
  return new Set([
    area.slug,
    ...data.areas
      .filter((a) => a.kind === "district" && a.parent === area.slug)
      .map((a) => a.slug),
  ]);
}

/** The rows of `sections` placed in `area`'s set, with the sheet's header counts. */
function sheetBase(
  data: CuratedData,
  sections: ChecklistSection[],
  area: Area,
): Omit<SheetBase, "back"> {
  const placed = placedSet(data, area);
  const own = sections
    .map((s) =>
      filterSection(s, (r) => r.area !== undefined && placed.has(r.area.slug)),
    )
    .filter((s) => s.total > 0);
  const rows = own.flatMap((s) => s.rows);
  const done = rows.filter((r) => r.checked).length;
  return {
    header: {
      name: area.name,
      left: rows.length - done,
      done,
      total: rows.length,
      subtitle:
        rows.length === 0
          ? "Nothing here yet"
          : done === rows.length
            ? "All done here"
            : `${rows.length - done} to do here`,
    },
    sections: own,
  };
}

/** The row linking to an area's sheet, with its badge (the unticked rows there). */
export function linkTo(
  data: CuratedData,
  sections: ChecklistSection[],
  area: Area,
): SheetLink {
  return {
    name: area.name,
    href: `/map/${area.slug}`,
    badge: sheetBase(data, sections, area).header.left,
  };
}

function backOf(data: CuratedData, area: Area): SheetBase["back"] {
  const parent =
    area.kind === "district"
      ? data.areas.find((a) => a.slug === area.parent)
      : undefined;
  return parent
    ? { href: `/map/${parent.slug}`, label: `Back to ${parent.name}` }
    : { href: "/map", label: "Back to map" };
}

function parentName(data: CuratedData, area: Area): string | undefined {
  return data.areas.find((a) => a.slug === area.parent)?.name;
}

function sheetFor(
  data: CuratedData,
  sections: ChecklistSection[],
  area: Area,
  current: string,
  districtMapRegions: readonly string[],
): AreaSheet {
  const parent = parentName(data, area);
  const base = {
    ...sheetBase(data, sections, area),
    back: backOf(data, area),
    ...(parent !== undefined && { parent }),
  };
  const link = (a: Area) => linkTo(data, sections, a);
  switch (area.kind) {
    case "county":
      return {
        kind: "county",
        ...base,
        regions: shownChildren(data, current, area, "region").map(link),
        towns: shownChildren(data, current, area, "district").map(link),
      };
    case "region": {
      const districts = data.areas.filter(
        (a) => a.kind === "district" && a.parent === area.slug,
      );
      return {
        kind: "region",
        ...base,
        districts: shownChildren(data, current, area, "district").map(link),
        ...(districtMapRegions.includes(area.slug) && {
          districtMap: districts.map((d, index): DistrictShape =>
            isShown(data, d, current)
              ? { reached: true, index, ...link(d) }
              : { reached: false, index },
          ),
        }),
      };
    }
    case "district":
      return { kind: "district", ...base };
  }
}

export function mapView(
  data: CuratedData,
  current: string,
  checks: Set<string>,
): MapView {
  const sections = mapSections(data, current, checks);
  const gate = nextGate(data, current);
  const counties = data.areas
    .filter((a) => a.kind === "county" && isShown(data, a, current))
    .map((a): MapCounty => ({ name: a.name, href: `/map/${a.slug}` }));
  const regions = data.areas
    .filter((a) => a.kind === "region")
    .map((area, index): MapRegion => {
      if (!isShown(data, area, current)) return { reached: false, index };
      return {
        reached: true,
        index,
        ...linkTo(data, sections, area),
      };
    });
  const unplaced = sections
    .flatMap((s) => s.rows)
    .filter((r) => r.area === undefined);
  return {
    header: {
      ...(gate && { eyebrow: `Before ${missionTitle(data, gate.mission)}` }),
      title: "Map",
    },
    counties,
    regions,
    anywhere:
      unplaced.length > 0 ? section("anywhere", "Anywhere", unplaced) : null,
  };
}

/**
 * The sheet for a county, region or district; null for an unknown slug or an
 * area that isn't shown (itself or its parent not yet visible), so the route
 * can't tell them apart. `districtMapRegions` is the code's list; it is a
 * parameter only so tests can draw a fixture region.
 */
export function areaSheet(
  data: CuratedData,
  current: string,
  checks: Set<string>,
  slug: string,
  districtMapRegions: readonly string[] = DISTRICT_MAP_REGIONS,
): AreaSheet | null {
  const sections = mapSections(data, current, checks);
  const area = data.areas.find((a) => a.slug === slug);
  if (!area || !isShown(data, area, current)) return null;
  return sheetFor(data, sections, area, current, districtMapRegions);
}
