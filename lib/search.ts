import { groupRows, isGone, rowView, type ChecklistRowView } from "./checklist";
import type {
  Area,
  Category,
  CuratedData,
  Item,
  OptionalMission,
} from "./curated";
import { closesIn, isAreaVisible, isTickable, isVisible } from "./gates";
import { itemRowData, optionalRowData, type ChecklistRowData } from "./home";
import { linkTo, mapSections } from "./map";

/**
 * Search view model (ADR 0015). It reads only what a player may already see:
 * visible items (ticked ones too), opened optional missions (the `isTickable`
 * set) and reached areas. A hidden entry is never matched, counted or named,
 * so a query for hidden text gives what a query for nonsense gives. The
 * property test in search.test.ts enforces it for every mission.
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
  /** Visible matches: areas and rows together. */
  count: number;
  /** In areas.yaml order. */
  areas: SearchArea[];
  /** Categories in the checklist's order, optional missions last. */
  groups: SearchGroup[];
}

/**
 * Lowercase, accents removed, apostrophes dropped ("Dunk's" is "dunks", as
 * written) and every other run of non-letters and non-digits one space.
 */
function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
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

const itemText = textOf((i: Item) => [i.title, i.how_to, i.location]);
const optionalText = textOf((o: OptionalMission) => [o.title]);
const areaText = textOf((a: Area) => [a.name, ...(a.aliases ?? [])]);

const matches = (text: string, words: string[]) =>
  words.every((w) => text.includes(w));

export function searchView(
  data: CuratedData,
  current: string,
  checkedIds: Set<string>,
  q: string,
): SearchView {
  const query = capQuery(q);
  const words = normalizeQuery(q);
  if (words.length === 0) return { query, count: 0, areas: [], groups: [] };

  const areas = data.areas.filter(
    (a) => isAreaVisible(data, a, current) && matches(areaText(a), words),
  );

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
    count: areaResults.length + rows.length,
    areas: areaResults,
    groups,
  };
}
