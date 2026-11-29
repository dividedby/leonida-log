import {
  COLLECTIBLE_GROUPS,
  type CollectibleGroup,
  type CollectibleSet,
  type CuratedData,
} from "./curated";
import {
  isSetVisible,
  isTrophyVisible,
  lockedRow,
  trainingLocked,
  type LockedRow,
} from "./gates";

/**
 * View model for the Collections screen (ADR 0016). Pages only render it. A
 * set shows once its visible_after_mission is reached and its area, if any, is
 * visible; a hidden one is only a count in its group's LockedRow, never its
 * name, id, total, targets, trophy or stored count. A trophy's name and target
 * show only while that trophy is visible (ADR 0014). Counts are the stored
 * ones, by set id: hidden sets' and orphan ids' are ignored.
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
  /** The stored count, clamped to 0..total; 0 when nothing is stored. */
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

function counterRow(
  data: CuratedData,
  current: string,
  set: CollectibleSet,
  stored: number,
): CounterRowView {
  const found = Math.min(Math.max(stored, 0), set.total);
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
  };
}

/**
 * The Collections screen at `current`. `counts` may hold any ids (the
 * repository's collectibleCounts()); only visible sets read it. Throws on an
 * unknown or optional current mission.
 */
export function collectionsView(
  data: CuratedData,
  current: string,
  counts: ReadonlyMap<string, number>,
): CollectionsView {
  const groups: CollectionsGroup[] = [];
  let at100 = 0;
  let visible = 0;

  for (const group of COLLECTIBLE_GROUPS) {
    const inGroup = data.collectibles.filter((s) => s.group === group);
    const rows = inGroup
      .filter((s) => isSetVisible(data, s, current))
      .map((s) => counterRow(data, current, s, counts.get(s.id) ?? 0));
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
