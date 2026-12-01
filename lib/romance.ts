import type { CuratedData } from "./curated";
import { rowView, section, isGone, type ChecklistSection } from "./checklist";
import {
  closesIn,
  isTrainingVisible,
  isVisible,
  lockedRow,
  missionTitle,
  trainingLocked,
  type LockedRow,
} from "./gates";
import { itemRowData, optionalRowData } from "./home";

/**
 * View model for the Romance screen (ADR 0019). Pages only render it. The
 * text is guidance only: nothing is stored, so no level is marked as the
 * player's. Every entry shows from its own visible_after_mission; the screen
 * has no view at all (null) before its first level shows.
 *
 * The flagged rows (`romance: true` on an item or an optional mission) reuse
 * the checklist's row rules: only visible items and opened optional missions
 * are rows, an unticked one past its cutoff is dropped as the map drops it,
 * and the hidden ones are only a count and the earliest unlock mission, never
 * a title. The stakes block may name its own before_gate while it shows, as an
 * item may (ADR 0002); it is gone once its lost_at_mission is reached.
 */

export interface RomanceStakes {
  /** "Before {gate title}": the stakes' own before_gate, which may be named. */
  badge: string;
  heading: string;
  lines: string[];
}

export interface RomanceLevelView {
  level: number;
  /** The level's name, or "Level 2" where the name is disputed and not stored. */
  label: string;
}

export interface RomanceView {
  stakes: RomanceStakes | null;
  levels: RomanceLevelView[];
  /** Null while no flagged row is visible. */
  rows: ChecklistSection | null;
  /** Flagged rows still hidden: a count and the earliest unlock mission's title. */
  locked: LockedRow | null;
  /** What raises and lowers the meter, as text; null while neither list has a visible entry. */
  moves: { raises: string[]; lowers: string[] } | null;
}

/** The fixed stakes heading: the one instruction the block gives. */
const STAKES_HEADING = "Reach level 3 first";

export function romanceView(
  data: CuratedData,
  current: string,
  checked: ReadonlySet<string>,
): RomanceView | null {
  const shows = (e: { visible_after_mission: string }) =>
    isTrainingVisible(data, e, current);
  const levels = data.romance.levels
    .filter(shows)
    .map((l) => ({ level: l.level, label: l.name ?? `Level ${l.level}` }));
  if (levels.length === 0) {
    // Still validates `current`: isTrainingVisible throws on an unknown slug.
    return null;
  }

  const raises = data.romance.raises.filter(shows).map((e) => e.text);
  const lowers = data.romance.lowers.filter(shows).map((e) => e.text);

  const { stakes } = data.romance;
  const showStakes =
    shows(stakes) &&
    (stakes.lost_at_mission === undefined ||
      closesIn(data, current, stakes.lost_at_mission).state !== "closed");

  const flaggedItems = data.items.filter((i) => i.romance);
  const flaggedOptionals = data.optionalMissions.filter((o) => o.romance);
  const rows = [
    ...flaggedItems
      .filter((i) => isVisible(data, i, current))
      .map((i) => itemRowData(data, i, current)),
    ...flaggedOptionals
      .filter((o) => shows({ visible_after_mission: o.opensAnchor }))
      .map((o) => optionalRowData(o, closesIn(data, current, o.closesAt))),
  ].filter((r) => !isGone(r, checked));

  return {
    stakes: showStakes
      ? {
          badge: `Before ${missionTitle(data, stakes.before_gate)}`,
          heading: STAKES_HEADING,
          lines: stakes.lines,
        }
      : null,
    levels,
    rows:
      rows.length === 0
        ? null
        : section(
            "relationship-rows",
            "Relationship rows",
            rows.map((r) => rowView(data, current, r, checked)),
          ),
    locked: lockedRow(
      data,
      trainingLocked(
        data,
        [
          ...flaggedItems.map((i) => ({
            visible_after_mission: i.visible_after_mission,
          })),
          ...flaggedOptionals.map((o) => ({
            visible_after_mission: o.opensAnchor,
          })),
        ],
        current,
      ),
    ),
    moves:
      raises.length === 0 && lowers.length === 0 ? null : { raises, lowers },
  };
}
