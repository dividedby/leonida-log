import { romanceTexts, type CuratedData } from "./curated";
import {
  chapterNameLeaks,
  missionTitleLeaks,
  trophyNameLeaks,
} from "./item-text";

/**
 * The text rules for romance.yaml (ADR 0019), used by the curated data tests:
 * a level's name and summary, a raise's or lower's text and the stakes lines
 * must not name a main or optional mission, a chapter or a trophy before the
 * entry is visible. The stakes block shows from Ocean Beach, so it may name
 * nothing that is hidden there except its own before_gate (ADR 0002, as an
 * item names its own gate). The item text rule and the area-name rule cover
 * the text too (lib/item-text.ts, lib/area-text.ts). Same whole-word matching.
 * Pure; the app never calls it.
 */

/**
 * Every place where romance text names a main mission later than the entry's
 * visible_after_mission, or an optional mission that opens later (its
 * `opens_after` anchor).
 */
export function romanceMissionTitleLeaks(data: CuratedData): string[] {
  return missionTitleLeaks(romanceTexts(data.romance), data);
}

/** Every place where romance text names a chapter before the chapter's first main mission. */
export function romanceChapterNameLeaks(data: CuratedData): string[] {
  return chapterNameLeaks(romanceTexts(data.romance), data);
}

/** Every place where romance text names a trophy that is hidden at the entry's gate. */
export function romanceTrophyNameLeaks(data: CuratedData): string[] {
  return trophyNameLeaks(romanceTexts(data.romance), data);
}
