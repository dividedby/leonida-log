import {
  itemTexts,
  optionalTexts,
  poiTexts,
  type CuratedData,
} from "./curated";
import {
  chapterNameLeaks,
  missionOrderOf,
  missionTitleLeaks,
  namesTitle,
  trophyNameLeaks,
} from "./item-text";

/**
 * The text rules for pois.yaml (ADR 0018), used by the curated data tests: a
 * POI's name, description, fee and aliases must not name a main or optional mission, a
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
  return trophyNameLeaks(poiTexts(data.pois), data);
}

/**
 * Every item whose title, how_to, location or an alias names a POI that becomes visible
 * after the item does. A POI visible by then may be named.
 */
export function itemPoiNameLeaks(data: CuratedData): string[] {
  const orderOf = missionOrderOf(data);
  const leaks: string[] = [];
  for (const item of data.items) {
    const showsAt = orderOf(item.visible_after_mission);
    for (const text of itemTexts(item)) {
      for (const poi of data.pois) {
        if (
          orderOf(poi.visible_after_mission) > showsAt &&
          namesTitle(text, poi.name)
        ) {
          leaks.push(`item ${item.id} names poi ${poi.id}`);
        }
      }
    }
  }
  return leaks;
}

/** Every text of `texts` that names a POI that becomes visible after the text can show. */
export function hiddenPoiNames(
  texts: { where: string; text: string; visibleAfter: string }[],
  data: CuratedData,
): string[] {
  const orderOf = missionOrderOf(data);
  const leaks: string[] = [];
  for (const t of texts) {
    const showsAt = orderOf(t.visibleAfter);
    for (const poi of data.pois) {
      if (
        orderOf(poi.visible_after_mission) > showsAt &&
        namesTitle(t.text, poi.name)
      ) {
        leaks.push(`${t.where} names poi ${poi.id}`);
      }
    }
  }
  return leaks;
}

/**
 * Every optional mission whose title, note or an alias (ADR 0020) names a POI
 * that is hidden at the mission's `opens_after` anchor.
 */
export function optionalPoiNameLeaks(data: CuratedData): string[] {
  return hiddenPoiNames(
    data.optionalMissions.flatMap((o) =>
      optionalTexts(o).map((text) => ({
        where: `optional ${o.slug}`,
        text,
        visibleAfter: o.opensAnchor,
      })),
    ),
    data,
  );
}

/**
 * Every POI alias (ADR 0020) that names a POI hidden at the aliased POI's own
 * gate. A POI's name and description are not read: they may name neighbours.
 */
export function poiAliasPoiNameLeaks(data: CuratedData): string[] {
  return hiddenPoiNames(
    data.pois.flatMap((p) =>
      (p.aliases ?? []).map((text) => ({
        where: `poi ${p.id}`,
        text,
        visibleAfter: p.visible_after_mission,
      })),
    ),
    data,
  );
}
