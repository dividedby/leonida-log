import { trainingTexts, type CuratedData } from "./curated";
import { missionTitleLeaks } from "./item-text";

/**
 * The mission title text rule for training.yaml (ADR 0012), used by the curated
 * data tests: a rule, place or challenge's text must not name a main or
 * optional mission before it is visible. Unlike an item, a training entry has
 * no gate title to exempt. Same whole-word matching as lib/area-text.ts and
 * lib/item-text.ts. Pure; the app never calls it.
 */

/**
 * Every place where training text names a main mission later than the entry's
 * visible_after_mission, or an optional mission that opens later (its
 * `opens_after` anchor).
 */
export function trainingMissionTitleLeaks(data: CuratedData): string[] {
  return missionTitleLeaks(trainingTexts(data.training), data);
}
