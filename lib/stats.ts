import type { CuratedData, Stat as TrainingStat } from "./curated";
import { CHARACTERS, STATS, type Character, type Stat } from "./db/schema";
import type { StatLevel } from "./db/repository";
import {
  areaTag,
  closesIn,
  countdownLabel,
  isTrainingVisible,
  missionTitle,
  trainingLocked,
  type AreaTag,
  type TrainingGate,
} from "./gates";
import { MAX_STAT_LEVEL } from "./stat-level";

/** View model for Stats, and the write-side parser for its level forms. */

const CHARACTER_NAMES: Record<Character, string> = {
  jason: "Jason",
  lucia: "Lucia",
};
const STAT_LABELS: Record<Stat, string> = {
  strength: "Strength",
  cardio: "Cardio",
  focus: "Focus",
};

export interface StatCard {
  character: Character;
  name: string;
  stats: {
    stat: Stat;
    label: string;
    level: number;
    /** Every level the picker offers, the current one flagged. */
    options: { level: number; current: boolean }[];
  }[];
}

/** Both characters, all three stats; a stat with no row yet is level 0. */
export function statsView(levels: StatLevel[]): StatCard[] {
  return CHARACTERS.map((character) => ({
    character,
    name: CHARACTER_NAMES[character],
    stats: STATS.map((stat) => {
      const level =
        levels.find((l) => l.character === character && l.stat === stat)
          ?.level ?? 0;
      return {
        stat,
        label: STAT_LABELS[stat],
        level,
        options: Array.from({ length: MAX_STAT_LEVEL + 1 }, (_, n) => ({
          level: n,
          current: n === level,
        })),
      };
    }),
  }));
}

/**
 * A section's hidden entries: the count and the one mission that unlocks the
 * earliest of them (a LockedRow). Never a hidden entry's text, area or id.
 */
export interface HowToLocked {
  count: number;
  unlockTitle: string;
}

export interface HowToRule {
  stat: TrainingStat;
  line: string;
}

export interface HowToPlace {
  id: string;
  name: string;
  stats: TrainingStat[];
  fee?: string;
  /** Present only when the place has an area and it is visible. */
  area?: AreaTag;
  /** "Closes in N missions" and the like; null when it never goes away. */
  countdownLabel: string | null;
}

export interface HowToChallenge {
  id: string;
  title: string;
  requirement: string;
  checked: boolean;
}

export interface StatsHowTo {
  rules: { rows: HowToRule[]; locked: HowToLocked | null };
  /** Closed places are left out, as a closed row is on the checklist. */
  places: { rows: HowToPlace[]; locked: HowToLocked | null };
  challenges: {
    rows: HowToChallenge[];
    /** Ticked among the visible rows only. */
    done: number;
    /** The visible rows only: never a count that includes hidden ones. */
    total: number;
    locked: HowToLocked | null;
  };
}

/**
 * The Stats how-to (ADR 0012) at `current`: rules, places and Fitness
 * challenges that are visible (their mission reached and their area visible),
 * each section with a locked count and the earliest unlock mission. A hidden
 * entry shows nowhere else. `checked` may hold any ids; only visible
 * challenges read it.
 */
export function statsHowTo(
  data: CuratedData,
  current: string,
  checked: ReadonlySet<string>,
): StatsHowTo {
  const lockedFor = (entries: TrainingGate[]): HowToLocked | null => {
    const summary = trainingLocked(data, entries, current);
    if (summary.count === 0 || summary.unlockMission === null) return null;
    return {
      count: summary.count,
      unlockTitle: missionTitle(data, summary.unlockMission),
    };
  };
  const shown = <T extends TrainingGate>(entries: T[]) =>
    entries.filter((e) => isTrainingVisible(data, e, current));

  const { rules, places, challenges } = data.training;

  const placeRows: HowToPlace[] = [];
  for (const place of shown(places)) {
    const closes = closesIn(data, current, place.lost_at_mission ?? "never");
    if (closes.state === "closed") continue;
    const area =
      place.area === undefined ? undefined : areaTag(data, current, place.area);
    placeRows.push({
      id: place.id,
      name: place.name,
      stats: place.stats,
      ...(place.fee === undefined ? {} : { fee: place.fee }),
      ...(area === undefined ? {} : { area }),
      countdownLabel: countdownLabel(closes),
    });
  }

  const challengeRows = shown(challenges).map((c) => ({
    id: c.id,
    title: c.title,
    requirement: c.requirement,
    checked: checked.has(c.id),
  }));

  return {
    rules: {
      rows: shown(rules).map((r) => ({ stat: r.stat, line: r.line })),
      locked: lockedFor(rules),
    },
    places: { rows: placeRows, locked: lockedFor(places) },
    challenges: {
      rows: challengeRows,
      done: challengeRows.filter((c) => c.checked).length,
      total: challengeRows.length,
      locked: lockedFor(challenges),
    },
  };
}

/** Plain decimal digits, no sign, padding, fraction or exponent. */
const LEVEL = /^(0|[1-9]\d*)$/;

/**
 * The FormData the picker's buttons submit: `character`, `stat` and the
 * target `level` (a level, not a delta, so a double tap can't drift). Null
 * unless all three are exactly valid.
 */
export function parseStatLevelInput(
  formData: FormData,
): { character: Character; stat: Stat; level: number } | null {
  const character = formData.get("character");
  const stat = formData.get("stat");
  const level = formData.get("level");
  if (
    typeof character !== "string" ||
    typeof stat !== "string" ||
    typeof level !== "string"
  ) {
    return null;
  }
  const knownCharacter = CHARACTERS.find((c) => c === character);
  const knownStat = STATS.find((s) => s === stat);
  if (!knownCharacter || !knownStat || !LEVEL.test(level)) return null;
  const value = Number(level);
  if (value > MAX_STAT_LEVEL) return null;
  return { character: knownCharacter, stat: knownStat, level: value };
}
