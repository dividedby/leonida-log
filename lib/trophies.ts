import {
  CATEGORIES,
  type CuratedData,
  type Trophy,
  type TrophyGrade,
  type TrophyKind,
  TROPHY_KINDS,
} from "./curated";
import {
  closesIn,
  isTickable,
  isTrophyVisible,
  lockedRow,
  trainingLocked,
  trophiesLocked,
  type LockedRow,
} from "./gates";
import {
  rowView,
  safeSources,
  section,
  type ChecklistRowView,
  type ChecklistSection,
} from "./checklist";
import { itemRowData, optionalRowData, type ChecklistRowData } from "./home";

/**
 * View models for the Trophies screen and a trophy's detail page (ADR 0014).
 * Pages only render them. A trophy shows once its visible_after_mission is
 * reached; a hidden one is only a count in its section's LockedRow, never its
 * name, grade, requirement or id. A link (an item or an optional mission)
 * counts and shows only while it is visible on the checklist. Nothing here
 * ticks a trophy: earned is the user's own tick, stored under the trophy's id.
 */

const SECTION_TITLES: Record<TrophyKind, string> = {
  story: "Story",
  side: "Side jobs",
  activity: "Activities and challenges",
  collect: "Collect and complete",
};

export interface LinkedProgress {
  done: number;
  total: number;
}

export interface TrophyRowView {
  id: string;
  name: string;
  grade: TrophyGrade;
  requirement: string;
  checked: boolean;
  /** Over the visible links only; null when none is visible. */
  linked: LinkedProgress | null;
  /** The detail page; null while no link is visible, so there is nothing to open. */
  href: string | null;
}

export interface TrophySection {
  kind: TrophyKind;
  title: string;
  rows: TrophyRowView[];
  /** Ticked among the visible rows only. */
  done: number;
  /** The visible rows only: never a count that includes hidden ones. */
  total: number;
  locked: LockedRow | null;
}

export interface TrophiesView {
  /** Visible trophies only, so the total of all of them shows only once every trophy is. */
  header: { earned: number; visible: number };
  sections: TrophySection[];
}

export interface TrophyDetail {
  id: string;
  name: string;
  grade: TrophyGrade;
  requirement: string;
  checked: boolean;
  linked: LinkedProgress | null;
  /** The visible linked entries by checklist category, then optional missions. */
  groups: ChecklistSection[];
  /** The hidden links: their count and the earliest unlock mission's title. */
  lockedLinks: LockedRow | null;
  sources: { title: string; url: string }[];
}

/** A link the user can see: its checklist row, built as the checklist builds it. */
function visibleLinks(
  data: CuratedData,
  current: string,
  trophy: Trophy,
): ChecklistRowData[] {
  const rows: ChecklistRowData[] = [];
  for (const id of trophy.links) {
    if (!isTickable(data, id, current)) continue;
    const item = data.items.find((i) => i.id === id);
    if (item) {
      rows.push(itemRowData(data, item, current));
      continue;
    }
    const optional = data.optionalMissions.find((o) => o.slug === id);
    if (optional) {
      rows.push(
        optionalRowData(optional, closesIn(data, current, optional.closesAt)),
      );
    }
  }
  return rows;
}

/** The links not yet visible, as what gates them: an item's mission, an optional's anchor. */
function hiddenLinkGates(
  data: CuratedData,
  current: string,
  trophy: Trophy,
): { visible_after_mission: string }[] {
  const gates: { visible_after_mission: string }[] = [];
  for (const id of trophy.links) {
    if (isTickable(data, id, current)) continue;
    const item = data.items.find((i) => i.id === id);
    const optional = data.optionalMissions.find((o) => o.slug === id);
    const mission = item?.visible_after_mission ?? optional?.opensAnchor;
    if (mission !== undefined) gates.push({ visible_after_mission: mission });
  }
  return gates;
}

function progress(
  rows: ChecklistRowData[],
  checked: ReadonlySet<string>,
): LinkedProgress | null {
  if (rows.length === 0) return null;
  return {
    done: rows.filter((r) => checked.has(r.id)).length,
    total: rows.length,
  };
}

/**
 * The Trophies screen at `current`. `checked` may hold any ids; only visible
 * trophies and visible links read it. Throws on an unknown or optional
 * current mission.
 */
export function trophiesView(
  data: CuratedData,
  current: string,
  checked: ReadonlySet<string>,
): TrophiesView {
  const sections: TrophySection[] = [];
  let earned = 0;
  let visible = 0;

  for (const kind of TROPHY_KINDS) {
    const ofKind = data.trophies.filter((t) => t.kind === kind);
    const shown = ofKind.filter((t) => isTrophyVisible(data, t, current));
    const locked = lockedRow(data, trophiesLocked(data, ofKind, current));
    if (shown.length === 0 && locked === null) continue;

    const rows = shown.map((t): TrophyRowView => {
      const linked = progress(visibleLinks(data, current, t), checked);
      return {
        id: t.id,
        name: t.name,
        grade: t.grade,
        requirement: t.requirement,
        checked: checked.has(t.id),
        linked,
        href: linked === null ? null : `/more/trophies/${t.id}`,
      };
    });
    const done = rows.filter((r) => r.checked).length;
    earned += done;
    visible += rows.length;
    sections.push({
      kind,
      title: SECTION_TITLES[kind],
      rows,
      done,
      total: rows.length,
      locked,
    });
  }

  return { header: { earned, visible }, sections };
}

/**
 * The detail page for a visible trophy; null for a hidden or unknown id (and
 * for an item or optional mission id), so the route can't reach a trophy past
 * the current mission. Curated fields only: no research background.
 */
export function trophyDetail(
  data: CuratedData,
  current: string,
  checked: ReadonlySet<string>,
  id: string,
): TrophyDetail | null {
  const trophy = data.trophies.find((t) => t.id === id);
  if (!trophy || !isTrophyVisible(data, trophy, current)) return null;

  const links = visibleLinks(data, current, trophy);
  const view = (row: ChecklistRowData): ChecklistRowView =>
    rowView(
      data,
      current,
      row,
      checked,
      // As the checklist's "No longer available": past its cutoff and not ticked.
      row.closes.state === "closed" && !checked.has(row.id),
    );

  const groups: ChecklistSection[] = [];
  for (const category of CATEGORIES) {
    const inCategory = links.filter(
      (r) => r.kind === "item" && r.category === category,
    );
    if (inCategory.length === 0) continue;
    groups.push(
      section(`category-${category}`, category, inCategory.map(view)),
    );
  }
  const optionals = links.filter((r) => r.kind === "optional");
  if (optionals.length > 0) {
    groups.push(section("optional", "Optional missions", optionals.map(view)));
  }

  return {
    id: trophy.id,
    name: trophy.name,
    grade: trophy.grade,
    requirement: trophy.requirement,
    checked: checked.has(trophy.id),
    linked: progress(links, checked),
    groups,
    lockedLinks: lockedRow(
      data,
      trainingLocked(data, hiddenLinkGates(data, current, trophy), current),
    ),
    // The trophy's own gate may be named, as on an item's detail (ADR 0002).
    sources: safeSources(
      data,
      current,
      trophy.visible_after_mission,
      trophy.sources,
    ),
  };
}
