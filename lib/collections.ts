import {
  COLLECTIBLE_GROUPS,
  distinctSections,
  isSetComplete,
  type CollectibleGroup,
  type CollectibleSet,
  type CollectibleSpot,
  type CuratedData,
} from "./curated";
import {
  areaTag,
  isSetVisible,
  isTrophyVisible,
  lockedRow,
  lockedSpots,
  trainingLocked,
  visibleSpots,
  type LockedRow,
} from "./gates";
import { regionTag, setHref, spotRow, type SpotRowView } from "./spots";

/**
 * View model for the Collections screen (ADR 0016). Pages only render it. A
 * set shows once its visible_after_mission is reached and its area, if any, is
 * visible; a hidden one is only a count in its group's LockedRow, never its
 * name, id, total, targets, trophy or stored count. A trophy's name and target
 * show only while that trophy is visible (ADR 0014). Counts are the stored
 * ones, by set id: hidden sets' and orphan ids' are ignored. A complete set
 * (ADR 0023: it lists exactly `total` spots, or `total` sections for a set that
 * counts sections) counts its ticked visible spots, or its finished sections,
 * instead, and its stored count only feeds a note until the ticks catch up.
 */

const GROUP_TITLES: Record<CollectibleGroup, string> = {
  collections: "Collections",
  exploration: "Exploration",
  activities: "Activities",
  discovery: "Discovery",
};

export interface CounterRowView {
  id: string;
  name: string;
  /**
   * The stored count, clamped to 0..total, 0 when nothing is stored; on a
   * complete set, the ticked visible spots instead, or on a set counted in
   * sections, the sections whose spots are all visible and all ticked.
   */
  found: number;
  total: number;
  /** Found has reached the figure the game calls 100% (the total unless a completion target is set). */
  at100: boolean;
  /** "100% at N"; null when the total is the 100% figure. */
  completionTarget: number | null;
  /** "Trophy at N · Name"; null while the set has no trophy or it is hidden. */
  trophy: { name: string; target: number } | null;
  /**
   * Where the bar's ticks sit, as counts: set only when the figure sits short
   * of the total. `trophy` is null while the trophy is hidden.
   */
  ticks: { completion: number | null; trophy: number | null };
  /** The set is complete (`isSetComplete`: `total` spots, or `total` sections for `counts: sections`), so `found` is derived and read-only (ADR 0023). */
  complete: boolean;
  /**
   * A complete set's stored count while it is above the ticked count: the page
   * says "You had counted N before spots were listed". Null otherwise.
   */
  oldCount: number | null;
  /**
   * What the count counts, said after it ("N of M sets"): the set's own `unit`,
   * else "sets" for a set counted in sections; absent for a set counted in spots
   * ("N of M found" / "N of M").
   */
  unit?: string;
  /** The set's page; null while the set lists no spots. */
  href: string | null;
}

export interface CollectionsGroup {
  group: CollectibleGroup;
  title: string;
  rows: CounterRowView[];
  /** Visible sets at 100% in this group. */
  at100: number;
  /** The group's visible sets only: never a count that includes hidden ones. */
  visible: number;
  /** "N more sets unlock after {mission}": the group's hidden sets. */
  locked: LockedRow | null;
}

export interface CollectionsView {
  /** "N of M sets at 100%": visible sets only, so the total of all sets shows only once every set is visible. */
  header: { at100: number; visible: number };
  groups: CollectionsGroup[];
}

/** The page's and More's subtitle; none while no set is visible (no locked count outside a LockedRow). */
export function setsAt100Label(
  header: CollectionsView["header"],
): string | undefined {
  return header.visible > 0
    ? `${header.at100} of ${header.visible} sets at 100%`
    : undefined;
}

/**
 * A complete set's found count. Only visible spots count: a tick left on a
 * hidden one counts nowhere. A set counted in sections counts the sections
 * whose spots are all visible and all ticked, so a section with a hidden spot
 * can't count yet.
 */
function tickedCount(
  data: CuratedData,
  current: string,
  set: CollectibleSet,
  checked: ReadonlySet<string>,
): number {
  const visible = visibleSpots(data, set, current);
  if (set.counts !== "sections") {
    return visible.filter((p) => checked.has(p.id)).length;
  }
  const shown = new Set(visible.map((p) => p.id));
  return distinctSections(set.spots).filter((section) =>
    (set.spots ?? [])
      .filter((p) => p.section === section)
      .every((p) => shown.has(p.id) && checked.has(p.id)),
  ).length;
}

function counterRow(
  data: CuratedData,
  current: string,
  set: CollectibleSet,
  stored: number,
  checked: ReadonlySet<string>,
): CounterRowView {
  const storedCount = Math.min(Math.max(stored, 0), set.total);
  const complete = isSetComplete(set);
  const found = complete
    ? tickedCount(data, current, set, checked)
    : storedCount;
  const target = set.completion_target ?? set.total;
  const trophy =
    set.trophy === undefined || set.trophy_target === undefined
      ? undefined
      : data.trophies.find((t) => t.id === set.trophy);
  const shownTrophy =
    trophy !== undefined &&
    set.trophy_target !== undefined &&
    isTrophyVisible(data, trophy, current)
      ? { name: trophy.name, target: set.trophy_target }
      : null;
  return {
    id: set.id,
    name: set.name,
    found,
    total: set.total,
    at100: found >= target,
    completionTarget: set.completion_target ?? null,
    trophy: shownTrophy,
    ticks: {
      completion: target < set.total ? target : null,
      trophy:
        shownTrophy !== null && shownTrophy.target < set.total
          ? shownTrophy.target
          : null,
    },
    complete,
    oldCount: complete && storedCount > found ? storedCount : null,
    ...(set.unit !== undefined || set.counts === "sections"
      ? { unit: set.unit ?? "sets" }
      : {}),
    href: (set.spots?.length ?? 0) > 0 ? setHref(set) : null,
  };
}

/**
 * The Collections screen at `current`. `counts` may hold any ids (the
 * repository's collectibleCounts()); only visible sets read it. `checked`
 * (checkedItemIds(), any ids) is read by complete sets, for their visible
 * spots only. Throws on an unknown or optional current mission.
 */
export function collectionsView(
  data: CuratedData,
  current: string,
  counts: ReadonlyMap<string, number>,
  checked: ReadonlySet<string> = new Set(),
): CollectionsView {
  const groups: CollectionsGroup[] = [];
  let at100 = 0;
  let visible = 0;

  for (const group of COLLECTIBLE_GROUPS) {
    const inGroup = data.collectibles.filter((s) => s.group === group);
    const rows = inGroup
      .filter((s) => isSetVisible(data, s, current))
      .map((s) => counterRow(data, current, s, counts.get(s.id) ?? 0, checked));
    const locked = lockedRow(data, trainingLocked(data, inGroup, current));
    if (rows.length === 0 && locked === null) continue;

    const done = rows.filter((r) => r.at100).length;
    at100 += done;
    visible += rows.length;
    groups.push({
      group,
      title: GROUP_TITLES[group],
      rows,
      at100: done,
      visible: rows.length,
      locked,
    });
  }

  return { header: { at100, visible }, groups };
}

/**
 * One heading's visible spots on a set page: a CategoryHeader with done/total,
 * then its rows. The heading is a section label when the set's spots carry
 * one, else an area's name.
 */
export interface SpotGroup {
  /** The area slug, or the section label; unique within the page. */
  key: string;
  title: string;
  done: number;
  total: number;
  rows: SpotRowView[];
}

export interface SetPageView {
  id: string;
  name: string;
  /**
   * "N of M sets" on a set counted in sections; else "N of M found" on a
   * complete set and "N of M" (the stored count) on a partial one.
   */
  subtitle: string;
  /**
   * The set's CounterRow: a read-only count when complete, else the stepper.
   * The page shows it without the name line, which the hero already carries.
   */
  counter: CounterRowView;
  /**
   * The visible spots by section when the set's spots carry one, else by area;
   * headings in the order each one's first spot is listed in the set.
   */
  groups: SpotGroup[];
  /** The hidden spots: their count and the earliest unlock mission's title. */
  locked: LockedRow | null;
}

/**
 * The page of one collectible set (ADR 0023). Null for an unknown id, a hidden
 * set and a set that lists no spots, so the route can't tell them apart. Spots
 * show once visible, grouped by section when they carry one and by area
 * otherwise, headings in the order each one's first spot is listed. Under a
 * section a row's tag is its area rolled up to region (`regionTag`), and a
 * section whose visible rows all roll up to one area has no tags, since its
 * heading already says where; a hidden spot never counts toward that; hidden ones are only the LockedRow's count and
 * unlock mission, never their text, section, area or id, so a section with no
 * visible spot has no heading. `counts` and `checked` may hold any ids; only
 * this set's and its visible spots' are read.
 */
export function setPageView(
  data: CuratedData,
  current: string,
  checked: ReadonlySet<string>,
  counts: ReadonlyMap<string, number>,
  id: string,
): SetPageView | null {
  const set = data.collectibles.find((s) => s.id === id);
  if (!set || (set.spots?.length ?? 0) === 0) return null;
  if (!isSetVisible(data, set, current)) return null;

  const counter = counterRow(
    data,
    current,
    set,
    counts.get(set.id) ?? 0,
    checked,
  );
  const spots = visibleSpots(data, set, current);
  const bySection = spots.some((p) => p.section !== undefined);
  const keyOf = (p: CollectibleSpot) => (bySection ? p.section : p.area);
  const groups: SpotGroup[] = [];
  for (const key of new Set(spots.map(keyOf))) {
    if (key === undefined) continue;
    const inGroup = spots.filter((p) => keyOf(p) === key);
    // A section is named by its label; an area by its visible tag.
    const title = bySection ? key : areaTag(data, current, key)?.name;
    if (title === undefined) continue;
    const rows = inGroup.map((p) => spotRow(data, current, p, checked, true));
    if (bySection) {
      // Where a heading is not an area, rows say their own, one level for all.
      const tags = inGroup.map((p) => regionTag(data, current, p.area));
      if (new Set(tags.map((t) => t?.slug)).size > 1) {
        rows.forEach((row, i) => {
          const tag = tags[i];
          if (tag !== undefined) row.area = tag;
        });
      }
    }
    groups.push({
      key,
      title,
      done: rows.filter((r) => r.checked).length,
      total: rows.length,
      rows,
    });
  }

  return {
    id: set.id,
    name: set.name,
    subtitle:
      counter.unit !== undefined
        ? `${counter.found} of ${counter.total} ${counter.unit}`
        : counter.complete
          ? `${counter.found} of ${counter.total} found`
          : `${counter.found} of ${counter.total}`,
    counter,
    groups,
    locked: lockedSpots(data, set, current),
  };
}

/** Plain decimal digits, no sign, padding, fraction or exponent; at most five. */
const FOUND = /^(0|[1-9]\d{0,4})$/;

/**
 * The FormData a counter's stepper and number field submit: `id` and the
 * target `found` count (a count, not a delta, so a double tap can't drift).
 * Null unless both are exactly valid. The upper bound is the set's total, which
 * the action and the repository check.
 */
export function parseCollectibleCountInput(
  formData: FormData,
): { id: string; found: number } | null {
  const id = formData.get("id");
  const found = formData.get("found");
  if (typeof id !== "string" || id === "") return null;
  if (typeof found !== "string" || !FOUND.test(found)) return null;
  return { id, found: Number(found) };
}
