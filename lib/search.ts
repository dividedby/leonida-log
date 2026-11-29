import { rowView, section, type ChecklistRowView } from "./checklist";
import { CATEGORIES, type Category, type CuratedData } from "./curated";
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

/** The query's words, normalised: the same way the text is. Empty when nothing is left. */
export function normalizeQuery(q: string): string[] {
  const capped = [...q].slice(0, MAX_QUERY_LENGTH).join("");
  const text = normalize(capped);
  return text === "" ? [] : text.split(" ");
}

// The normalised text of an entry depends on the entry alone, so it is kept per
// object: a search over the whole data set normalises it once. Curated data is
// never mutated after loading, so the cache can't go stale.
const normalized = new WeakMap<object, string>();

function haystack(entry: object, fields: (string | undefined)[]): string {
  let text = normalized.get(entry);
  if (text === undefined) {
    text = fields
      .filter((f): f is string => f !== undefined)
      .map(normalize)
      .join(" ");
    normalized.set(entry, text);
  }
  return text;
}

const matches = (text: string, words: string[]) =>
  words.every((w) => text.includes(w));

export function searchView(
  data: CuratedData,
  current: string,
  checkedIds: Set<string>,
  q: string,
): SearchView {
  const query = [...q].slice(0, MAX_QUERY_LENGTH).join("");
  const words = normalizeQuery(q);
  if (words.length === 0) return { query, count: 0, areas: [], groups: [] };

  const areas = data.areas.filter(
    (a) =>
      isAreaVisible(data, a, current) &&
      matches(haystack(a, [a.name, ...(a.aliases ?? [])]), words),
  );

  const rows: ChecklistRowData[] = [
    ...data.items
      .filter(
        (i) =>
          isVisible(data, i, current) &&
          matches(haystack(i, [i.title, i.how_to, i.location]), words),
      )
      .map((i) => itemRowData(data, i, current)),
    ...data.optionalMissions
      .filter(
        (o) =>
          isTickable(data, o.slug, current) &&
          matches(haystack(o, [o.title]), words),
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
  const view = (r: ChecklistRowData) =>
    rowView(
      data,
      current,
      r,
      checkedIds,
      r.closes.state === "closed" && !checkedIds.has(r.id),
    );
  const groups: SearchGroup[] = [];
  const group = (
    category: SearchGroup["category"],
    label: string,
    inGroup: ChecklistRowData[],
  ) => {
    if (inGroup.length === 0) return;
    const { done, total, rows } = section(category, label, inGroup.map(view));
    groups.push({ category, label, done, total, rows });
  };
  for (const category of CATEGORIES) {
    group(
      category,
      category,
      rows.filter((r) => r.kind === "item" && r.category === category),
    );
  }
  group(
    "optional",
    "Optional missions",
    rows.filter((r) => r.kind === "optional"),
  );

  return {
    query,
    count: areaResults.length + rows.length,
    areas: areaResults,
    groups,
  };
}
