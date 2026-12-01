import { profileTexts, type CuratedData } from "./curated";
import {
  chapterNameLeaks,
  missionTitleLeaks,
  trophyNameLeaks,
} from "./item-text";

/**
 * The text rules for criminal-profile.yaml (ADR 0019), used by the curated data
 * tests: a tier's moves and effects must not name a main or optional mission,
 * a chapter or a trophy before the tier is visible. The item text rule and the
 * area-name rule cover the text too (lib/item-text.ts, lib/area-text.ts). Same
 * whole-word matching. Pure; the app never calls it.
 */

/**
 * Every place where profile text names a main mission later than the tier's
 * visible_after_mission, or an optional mission that opens later (its
 * `opens_after` anchor).
 */
export function profileMissionTitleLeaks(data: CuratedData): string[] {
  return missionTitleLeaks(profileTexts(data.criminalProfile), data);
}

/** Every place where profile text names a chapter before the chapter's first main mission. */
export function profileChapterNameLeaks(data: CuratedData): string[] {
  return chapterNameLeaks(profileTexts(data.criminalProfile), data);
}

/** Every place where profile text names a trophy that is hidden at the tier's gate. */
export function profileTrophyNameLeaks(data: CuratedData): string[] {
  return trophyNameLeaks(profileTexts(data.criminalProfile), data);
}
