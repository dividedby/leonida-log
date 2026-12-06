import type { CollectibleSet, CollectibleSpot, CuratedData } from "./curated";
import { areaTag, visibleSpots, type AreaTag } from "./gates";
import { placedSet } from "./map";

/**
 * Row view models for collectible spots (ADR 0023). Pages only render them. A
 * spot shows once it is visible (`visibleSpots`: its set, its own mission and
 * its area); a hidden one is never named here, and a tick on one is ignored
 * because only visible spots read `checked`.
 */

export interface SpotRowView {
  id: string;
  /** The row's label: how to find it. */
  location: string;
  checked: boolean;
  /** The spot's area, where the view has no heading for it; always a visible area. */
  area?: AreaTag;
}

/** A set's visible spots on a sheet or in results: a header naming the set, then its rows. */
export interface SpotSetGroup {
  id: string;
  name: string;
  /** The set's page. */
  href: string;
  /** Ticked rows among `rows`. */
  done: number;
  total: number;
  rows: SpotRowView[];
}

/** The set page's address; the one place it is written. */
export function setHref(set: Pick<CollectibleSet, "id">): string {
  return `/more/collections/${set.id}`;
}

/**
 * A spot's area rolled up to region level: a district gives its parent
 * region, a region or county itself. Undefined, like `areaTag`, when the area
 * (or the parent) is unknown or not yet visible.
 */
export function regionTag(
  data: CuratedData,
  current: string,
  slug: string,
): AreaTag | undefined {
  const area = data.areas.find((a) => a.slug === slug);
  return areaTag(
    data,
    current,
    area?.kind === "district" && area.parent !== undefined ? area.parent : slug,
  );
}

/**
 * A visible spot's row. The area tag is left off when the spot's area is
 * `hideTagFor` (a sheet needs no tag for its own area) and, where the view
 * groups by area, never needed: pass `true`.
 */
export function spotRow(
  data: CuratedData,
  current: string,
  spot: CollectibleSpot,
  checked: ReadonlySet<string>,
  hideTagFor?: string | true,
): SpotRowView {
  const tag =
    hideTagFor === true || hideTagFor === spot.area
      ? undefined
      : areaTag(data, current, spot.area);
  return {
    id: spot.id,
    location: spot.location,
    checked: checked.has(spot.id),
    ...(tag === undefined ? {} : { area: tag }),
  };
}

/** A set's group over `spots` (visible ones, already filtered); null when there are none. */
export function spotSetGroup(
  data: CuratedData,
  current: string,
  set: CollectibleSet,
  spots: CollectibleSpot[],
  checked: ReadonlySet<string>,
  hideTagFor?: string | true,
): SpotSetGroup | null {
  if (spots.length === 0) return null;
  const rows = spots.map((p) => spotRow(data, current, p, checked, hideTagFor));
  return {
    id: set.id,
    name: set.name,
    href: setHref(set),
    done: rows.filter((r) => r.checked).length,
    total: rows.length,
    rows,
  };
}

/**
 * The spot sections of one area's sheet (ADR 0023): per set in
 * collectibles.yaml order, the visible spots in the sheet's placed set (the
 * area and its districts, as for its rows and Places), with an area tag where
 * the spot's area is not the sheet's own. Sets with none are left out, and
 * there is no LockedRow or hidden count (ADR 0010). `checked` may hold any ids;
 * only visible spots read it. Empty for an unknown area.
 */
export function areaSpotGroups(
  data: CuratedData,
  current: string,
  areaSlug: string,
  checked: ReadonlySet<string>,
): SpotSetGroup[] {
  const area = data.areas.find((a) => a.slug === areaSlug);
  if (!area) return [];
  const placed = placedSet(data, area);
  return data.collectibles.flatMap((set) => {
    const group = spotSetGroup(
      data,
      current,
      set,
      visibleSpots(data, set, current).filter((p) => placed.has(p.area)),
      checked,
      areaSlug,
    );
    return group === null ? [] : [group];
  });
}
