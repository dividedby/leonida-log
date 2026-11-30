import { poiTexts, type CuratedData } from "./curated";
import {
  chapterNameLeaks,
  missionOrderOf,
  missionTitleLeaks,
  namesTitle,
} from "./item-text";

/**
 * The text rules for pois.yaml (ADR 0018), used by the curated data tests: a
 * POI's name, description and fee must not name a main or optional mission, a
 * chapter or a trophy before the POI is visible, and an item's text must not
 * name a POI that is hidden at the item's gate. The item text rule and the
 * area-name rule cover the POI text too (lib/item-text.ts, lib/area-text.ts).
 * Same whole-word matching. Pure; the app never calls it.
 */

/**
 * Every place where a POI's text names a main mission later than the POI's
 * visible_after_mission, or an optional mission that opens later (its
 * `opens_after` anchor).
 */
export function poiMissionTitleLeaks(data: CuratedData): string[] {
  return missionTitleLeaks(poiTexts(data.pois), data);
}

/** Every place where a POI's text names a chapter before the chapter's first main mission. */
export function poiChapterNameLeaks(data: CuratedData): string[] {
  return chapterNameLeaks(poiTexts(data.pois), data);
}

/**
 * Every POI whose text contains the name of a trophy that is hidden at the
 * POI's gate (ADR 0014: a trophy's name shows only once it is visible). A
 * trophy the player can already see may be named.
 */
export function poiTrophyNameLeaks(data: CuratedData): string[] {
  const orderOf = missionOrderOf(data);
  const leaks: string[] = [];
  for (const t of poiTexts(data.pois)) {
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

/**
 * Every item whose title, how_to or location names a POI that becomes visible
 * after the item does. A POI visible by then may be named.
 */
export function itemPoiNameLeaks(data: CuratedData): string[] {
  const orderOf = missionOrderOf(data);
  const leaks: string[] = [];
  for (const item of data.items) {
    const text = `${item.title} ${item.how_to} ${item.location ?? ""}`;
    const showsAt = orderOf(item.visible_after_mission);
    for (const poi of data.pois) {
      if (
        orderOf(poi.visible_after_mission) > showsAt &&
        namesTitle(text, poi.name)
      ) {
        leaks.push(`item ${item.id} names poi ${poi.id}`);
      }
    }
  }
  return leaks;
}
