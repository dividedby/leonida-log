import { groupRows, isGone, rowView, type ChecklistRowView } from "./checklist";
import {
  PLACES_KIND_ORDER,
  type Area,
  type Category,
  type CollectibleSpot,
  type CuratedData,
  type Item,
  type OptionalMission,
  type Poi,
} from "./curated";
import type { SpoilerMode } from "./db/schema";
import {
  closesIn,
  isAreaVisible,
  isPoiVisible,
  isTickable,
  isVisible,
  visibleSpots,
} from "./gates";
import { itemRowData, optionalRowData, type ChecklistRowData } from "./home";
import { linkTo, mapSections } from "./map";
import { normalize } from "./normalize";
import { searchPlaceRow, type PlaceRowView } from "./places";
import { spotSetGroup, type SpotSetGroup } from "./spots";

/**
 * Search view model (ADR 0015, ADR 0020). It reads only what a player may
 * already see: visible items (ticked ones too), opened optional missions (the
 * `isTickable` set), visible POIs (closed ones too), visible collectible spots
 * (ADR 0023, on their location, section and their set's name) and reached areas, with
 * the aliases of each. An alias is read only with its entry, never for a hidden
 * one. A hidden entry is never matched, counted or named, so a query for hidden
 * text gives what a query for nonsense gives. The property test in
 * search.test.ts enforces it for every mission.
 */

export const MAX_QUERY_LENGTH = 100;

export interface SearchArea {
  slug: string;
  name: string;
  /** Unticked rows on the area's sheet: the Map's badge. */
  badge: number;
  href: string;
}

export interface SearchGroup {
  category: Category | "optional";
  /** The category name, or "Optional missions". */
  label: string;
  /** Ticked rows among this group's matches. */
  done: number;
  total: number;
  rows: ChecklistRowView[];
}

export interface SearchView {
  /** The query as typed, cut at 100 characters. */
  query: string;
  /** Visible matches: areas, places, spots and rows together. */
  count: number;
  /** In areas.yaml order. */
  areas: SearchArea[];
  /** The Places screen's rows: by kind in `PLACES_KIND_ORDER`, then file order. */
  pois: PlaceRowView[];
  /** Matching collectible spots (ADR 0023) grouped by set in collectibles.yaml order, after Places. */
  spots: SpotSetGroup[];
  /** Categories in the checklist's order, optional missions last. */
  groups: SearchGroup[];
}

/** The first 100 characters of the query, cut before it is normalised. */
function capQuery(q: string): string {
  return [...q].slice(0, MAX_QUERY_LENGTH).join("");
}

/** The query's words, normalised: the same way the text is. Empty when nothing is left. */
export function normalizeQuery(q: string): string[] {
  const text = normalize(capQuery(q));
  return text === "" ? [] : text.split(" ");
}

/**
 * The key a zero-result search is logged under (ADR 0020): the normalised words
 * of the first 100 characters joined by one space. Null when nothing is left.
 * It is built from the query alone, so a hidden title and nonsense give the
 * same shape.
 */
export function missKey(q: string): string | null {
  const words = normalizeQuery(q);
  return words.length === 0 ? null : words.join(" ");
}

/**
 * The searchable text of an entry kind, normalised. It depends on the entry
 * alone, so it is kept per object and a search over the whole data set
 * normalises each entry once. The cache is keyed by entry only, so each kind
 * is built here with its one fixed field list and call sites can't pass a
 * different one. Curated data is never mutated after loading, so the cache
 * can't go stale.
 */
function textOf<T extends object>(
  fields: (entry: T) => (string | undefined)[],
): (entry: T) => string {
  const cache = new WeakMap<T, string>();
  return (entry) => {
    let text = cache.get(entry);
    if (text === undefined) {
      text = fields(entry)
        .filter((f): f is string => f !== undefined)
        .map(normalize)
        .join(" ");
      cache.set(entry, text);
    }
    return text;
  };
}

const itemText = textOf((i: Item) => [
  i.title,
  ...(i.aliases ?? []),
  i.how_to,
  i.location,
]);
const optionalText = textOf((o: OptionalMission) => [
  o.title,
  ...(o.aliases ?? []),
]);
const poiText = textOf((p: Poi) => [
  p.name,
  ...(p.aliases ?? []),
  p.description,
]);
const areaText = textOf((a: Area) => [a.name, ...(a.aliases ?? [])]);
// A spot belongs to one set, so its text, which includes the set's name, is
// cached by the spot alone.
const spotTextCache = new WeakMap<CollectibleSpot, string>();
function spotText(spot: CollectibleSpot, setName: string): string {
  let text = spotTextCache.get(spot);
  if (text === undefined) {
    text = [spot.location, spot.section ?? "", setName]
      .map(normalize)
      .join(" ");
    spotTextCache.set(spot, text);
  }
  return text;
}

const matches = (text: string, words: string[]) =>
  words.every((w) => text.includes(w));

/**
 * `found` is the stored found marks (the repository's poiVisits(), any ids) and
 * `spoilerMode` decides whether an unfound easter egg's row keeps its spoiler
 * bar, as on Places. Only a visible POI reads either.
 */
export function searchView(
  data: CuratedData,
  current: string,
  checkedIds: Set<string>,
  q: string,
  found: ReadonlySet<string> = new Set(),
  spoilerMode: SpoilerMode = "safe",
): SearchView {
  const query = capQuery(q);
  const words = normalizeQuery(q);
  if (words.length === 0) {
    return { query, count: 0, areas: [], pois: [], spots: [], groups: [] };
  }

  const areas = data.areas.filter(
    (a) => isAreaVisible(data, a, current) && matches(areaText(a), words),
  );

  // A closed POI is listed, as on Places. An unfound easter egg is matched and
  // keeps its spoiler bar (ADR 0020).
  const pois = PLACES_KIND_ORDER.flatMap((kind) =>
    data.pois
      .filter(
        (p) =>
          p.kind === kind &&
          isPoiVisible(data, p, current) &&
          matches(poiText(p), words),
      )
      .map((p) => searchPlaceRow(data, current, p, found, spoilerMode)),
  );

  // Visible spots only, matched on their location, section and their set's name; each
  // row keeps its area tag, as results have no heading for it.
  const spots = data.collectibles.flatMap((set) => {
    const group = spotSetGroup(
      data,
      current,
      set,
      visibleSpots(data, set, current).filter((p) =>
        matches(spotText(p, set.name), words),
      ),
      checkedIds,
    );
    return group === null ? [] : [group];
  });

  const rows: ChecklistRowData[] = [
    ...data.items
      .filter((i) => isVisible(data, i, current) && matches(itemText(i), words))
      .map((i) => itemRowData(data, i, current)),
    ...data.optionalMissions
      .filter(
        (o) =>
          isTickable(data, o.slug, current) && matches(optionalText(o), words),
      )
      .map((o) => optionalRowData(o, closesIn(data, current, o.closesAt))),
  ];

  // The Map's own sections, only when an area matched: the badge counts come from them.
  const sections =
    areas.length > 0 ? mapSections(data, current, checkedIds) : [];
  const areaResults = areas.map((a): SearchArea => {
    const { name, href, badge } = linkTo(data, sections, a);
    return { slug: a.slug, name, badge, href };
  });

  // As on the checklist, a row past its cutoff and not ticked can't be done.
  const groups = groupRows(
    rows,
    (r) => rowView(data, current, r, checkedIds, isGone(r, checkedIds)),
    (group) => group,
  ).map(({ group, section: { title, done, total, rows } }): SearchGroup => ({
    category: group,
    label: title,
    done,
    total,
    rows,
  }));

  return {
    query,
    count:
      areaResults.length +
      pois.length +
      spots.reduce((n, g) => n + g.rows.length, 0) +
      rows.length,
    areas: areaResults,
    pois,
    spots,
    groups,
  };
}
