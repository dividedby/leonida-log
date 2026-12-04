import { groupRows, isGone, rowView, type ChecklistRowView } from "./checklist";
import {
  PLACES_KIND_ORDER,
  type Area,
  type Category,
  type CollectibleSet,
  type CollectibleSpot,
  type CuratedData,
  type Item,
  type Mission,
  type OptionalMission,
  type Poi,
} from "./curated";
import type { SpoilerMode } from "./db/schema";
import {
  closesIn,
  isAreaVisible,
  isMissionReached,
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
 * (ADR 0023, on their location, section and their set's name), reached areas
 * and reached main missions (the current one and earlier, on title, description
 * and aliases; ADR 0020, amended 2026-12-04), with the aliases of each. An
 * alias is read only with its entry, never for a hidden one. A hidden entry is never matched, counted or named, so a query for hidden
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

/** A reached main mission in results: plain text, no page to open. */
export interface SearchMission {
  /** Position in the story; the row's key. */
  order: number;
  title: string;
  /** The picker's line; null when the mission has none. */
  description: string | null;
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
  /** Reached main missions that match, in story order, after the spots. */
  missions: SearchMission[];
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
const missionText = textOf((m: Mission) => [
  m.title,
  m.description ?? undefined,
  ...(m.aliases ?? []),
]);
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

interface Searchable<T> {
  entry: T;
  text: string;
}

/**
 * What a player at `current` may see, with each entry's searchable text: the
 * gating half of a search, which no query changes.
 */
interface VisibleSet {
  areas: Searchable<Area>[];
  /** By kind in `PLACES_KIND_ORDER`, then file order. */
  pois: Searchable<Poi>[];
  /** Per set in collectibles.yaml order; sets with no visible spot are left out. */
  spots: { set: CollectibleSet; spots: Searchable<CollectibleSpot>[] }[];
  items: Searchable<Item>[];
  optionals: Searchable<OptionalMission>[];
  /** The current mission and earlier ones, in story order. */
  missions: Searchable<Mission>[];
}

// Keyed by the data object, then the mission. Curated data is never mutated
// after loading, and ownedCurated hands out a new object when ownership hides
// anything, so an entry can't go stale. A data object that is dropped takes
// its entries with it.
const visibleSets = new WeakMap<CuratedData, Map<string, VisibleSet>>();

function visibleAt(data: CuratedData, current: string): VisibleSet {
  let byMission = visibleSets.get(data);
  if (byMission === undefined) visibleSets.set(data, (byMission = new Map()));
  let visible = byMission.get(current);
  if (visible === undefined) {
    visible = {
      areas: data.areas
        .filter((a) => isAreaVisible(data, a, current))
        .map((a) => ({ entry: a, text: areaText(a) })),
      pois: PLACES_KIND_ORDER.flatMap((kind) =>
        data.pois
          .filter((p) => p.kind === kind && isPoiVisible(data, p, current))
          .map((p) => ({ entry: p, text: poiText(p) })),
      ),
      spots: data.collectibles.flatMap((set) => {
        const spots = visibleSpots(data, set, current).map((p) => ({
          entry: p,
          text: spotText(p, set.name),
        }));
        return spots.length === 0 ? [] : [{ set, spots }];
      }),
      items: data.items
        .filter((i) => isVisible(data, i, current))
        .map((i) => ({ entry: i, text: itemText(i) })),
      optionals: data.optionalMissions
        .filter((o) => isTickable(data, o.slug, current))
        .map((o) => ({ entry: o, text: optionalText(o) })),
      missions: data.missions
        .filter((m) => isMissionReached(data, m, current))
        .map((m) => ({ entry: m, text: missionText(m) })),
    };
    byMission.set(current, visible);
  }
  return visible;
}

/**
 * The entries a query matches among the visible ones: the first half of a
 * search. It reads no ticks, found marks or spoiler mode, so one match can be
 * rendered with any of them.
 */
export interface SearchMatch {
  query: string;
  /** No query words: nothing matches and nothing renders. */
  blank: boolean;
  areas: Area[];
  pois: Poi[];
  spots: { set: CollectibleSet; spots: CollectibleSpot[] }[];
  items: Item[];
  optionals: OptionalMission[];
  missions: Mission[];
}

export function searchMatch(
  data: CuratedData,
  current: string,
  q: string,
): SearchMatch {
  const query = capQuery(q);
  const words = normalizeQuery(q);
  if (words.length === 0) {
    return {
      query,
      blank: true,
      areas: [],
      pois: [],
      spots: [],
      items: [],
      optionals: [],
      missions: [],
    };
  }
  const visible = visibleAt(data, current);
  const hits = <T>(list: Searchable<T>[]) =>
    list.filter((e) => matches(e.text, words)).map((e) => e.entry);
  return {
    query,
    blank: false,
    areas: hits(visible.areas),
    pois: hits(visible.pois),
    // Matched on their location, section and their set's name.
    spots: visible.spots.flatMap(({ set, spots }) => {
      const hit = hits(spots);
      return hit.length === 0 ? [] : [{ set, spots: hit }];
    }),
    items: hits(visible.items),
    optionals: hits(visible.optionals),
    missions: hits(visible.missions),
  };
}

/**
 * The second half of a search: the matched entries as rows, with the ticks,
 * found marks and spoiler mode. `found` is the stored found marks (the
 * repository's poiVisits(), any ids) and `spoilerMode` decides whether an
 * unfound easter egg's row keeps its spoiler bar, as on Places. Only a visible
 * POI reads either.
 */
export function searchRender(
  data: CuratedData,
  current: string,
  match: SearchMatch,
  checkedIds: Set<string>,
  found: ReadonlySet<string> = new Set(),
  spoilerMode: SpoilerMode = "safe",
): SearchView {
  const { query } = match;
  if (match.blank) {
    return {
      query,
      count: 0,
      areas: [],
      pois: [],
      spots: [],
      missions: [],
      groups: [],
    };
  }

  // A closed POI is listed, as on Places. An unfound easter egg is matched and
  // keeps its spoiler bar (ADR 0020).
  const pois = match.pois.map((p) =>
    searchPlaceRow(data, current, p, found, spoilerMode),
  );

  // Each row keeps its area tag, as results have no heading for it.
  const spots = match.spots.flatMap(({ set, spots }) => {
    const group = spotSetGroup(data, current, set, spots, checkedIds);
    return group === null ? [] : [group];
  });

  // A reached main mission has no page and no tick: its title and its line.
  const missions = match.missions.map((m): SearchMission => ({
    order: m.order,
    title: m.title,
    description: m.description,
  }));

  const rows: ChecklistRowData[] = [
    ...match.items.map((i) => itemRowData(data, i, current)),
    ...match.optionals.map((o) =>
      optionalRowData(o, closesIn(data, current, o.closesAt)),
    ),
  ];

  // The Map's own sections, only when an area matched: the badge counts come from them.
  const sections =
    match.areas.length > 0 ? mapSections(data, current, checkedIds) : [];
  const areaResults = match.areas.map((a): SearchArea => {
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
      missions.length +
      rows.length,
    areas: areaResults,
    pois,
    spots,
    missions,
    groups,
  };
}

/** `searchMatch` then `searchRender`; see `searchRender` for `found` and `spoilerMode`. */
export function searchView(
  data: CuratedData,
  current: string,
  checkedIds: Set<string>,
  q: string,
  found: ReadonlySet<string> = new Set(),
  spoilerMode: SpoilerMode = "safe",
): SearchView {
  return searchRender(
    data,
    current,
    searchMatch(data, current, q),
    checkedIds,
    found,
    spoilerMode,
  );
}
