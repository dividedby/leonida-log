import { spotTexts, type CuratedData } from "./curated";
import {
  chapterNameLeaks,
  missionTitleLeaks,
  trophyNameLeaks,
} from "./item-text";
import { hiddenPoiNames } from "./poi-text";
import { nearCopies } from "./trophy-text";

/**
 * The text rules for collectible spots (ADR 0023), used by the curated data
 * tests: a spot's `location` must not name a main or optional mission, a
 * chapter, a trophy or a POI before the spot is visible, and must not be a near
 * copy of the research run's one-line summaries. The item title rule, the area
 * rule and the source-name rule cover the same text (lib/item-text.ts,
 * lib/area-text.ts, lib/source-text.ts). Same whole-word matching. Pure; the
 * app never calls it.
 */

/**
 * Every place where a spot's location names a main mission later than the
 * spot's visible_after_mission, or an optional mission that opens later (its
 * `opens_after` anchor).
 */
export function spotMissionTitleLeaks(data: CuratedData): string[] {
  return missionTitleLeaks(spotTexts(data.collectibles), data);
}

/** Every place where a spot's location names a chapter before the chapter's first main mission. */
export function spotChapterNameLeaks(data: CuratedData): string[] {
  return chapterNameLeaks(spotTexts(data.collectibles), data);
}

/**
 * Every spot whose location names a trophy that is hidden at the spot's gate
 * (ADR 0014: a trophy's name shows only once it is visible).
 */
export function spotTrophyNameLeaks(data: CuratedData): string[] {
  return trophyNameLeaks(spotTexts(data.collectibles), data);
}

/** Every spot whose location names a POI that becomes visible after the spot does. */
export function spotPoiNameLeaks(data: CuratedData): string[] {
  return hiddenPoiNames(spotTexts(data.collectibles), data);
}

/**
 * Every spot location that is a near copy of one of its `lines` (keyed by spot
 * id), by the trophy requirement rule (lib/trophy-text.ts) with the overlap
 * ratio read per sentence of the line. A spot with no entry is not checked.
 */
export function spotNearCopies(
  data: CuratedData,
  lines: Record<string, string[]>,
): string[] {
  return nearCopies(
    data.collectibles.flatMap((s) =>
      (s.spots ?? []).map((p) => ({ id: p.id, text: p.location })),
    ),
    lines,
    { perSentence: true },
  ).map((c) => `spot ${c.id} location copies "${c.line}"`);
}
