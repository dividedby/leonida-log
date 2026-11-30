import { collectibleTexts, type CuratedData } from "./curated";
import {
  chapterNameLeaks,
  missionOrderOf,
  missionTitleLeaks,
  namesTitle,
} from "./item-text";

/**
 * The text rules for collectibles.yaml (ADR 0016), used by the curated data
 * tests: a set's name must not name a main or optional mission, a chapter or a
 * trophy before the set is visible. The item text rule and the area-name rule
 * cover the same text (lib/item-text.ts, lib/area-text.ts). Same whole-word
 * matching. Pure; the app never calls it.
 */

/**
 * Every place where a set's name names a main mission later than the set's
 * visible_after_mission, or an optional mission that opens later (its
 * `opens_after` anchor).
 */
export function collectibleMissionTitleLeaks(data: CuratedData): string[] {
  return missionTitleLeaks(collectibleTexts(data.collectibles), data);
}

/** Every place where a set's name names a chapter before the chapter's first main mission. */
export function collectibleChapterNameLeaks(data: CuratedData): string[] {
  return chapterNameLeaks(collectibleTexts(data.collectibles), data);
}

/**
 * Every set whose name contains the name of a trophy that is hidden at the
 * set's gate (ADR 0014: a trophy's name shows only once it is visible). A trophy
 * the player can already see may be named.
 */
export function collectibleTrophyNameLeaks(data: CuratedData): string[] {
  const orderOf = missionOrderOf(data);
  const leaks: string[] = [];
  for (const t of collectibleTexts(data.collectibles)) {
    const showsAt = orderOf(t.visibleAfter);
    for (const trophy of data.trophies) {
      if (
        orderOf(trophy.visible_after_mission) > showsAt &&
        namesTitle(t.text, trophy.name)
      ) {
        leaks.push(`${t.where} names trophy ${trophy.id}`);
      }
    }
  }
  return leaks;
}
