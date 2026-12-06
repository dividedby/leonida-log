import {
  collectibleTexts,
  itemTexts,
  normalizeAreaName,
  optionalTexts,
  poiTexts,
  profileTexts,
  romanceTexts,
  spotTexts,
  trainingTexts,
  trophyTexts,
  type Area,
  type CuratedData,
} from "./curated";

/**
 * The area text rule (ADR 0010), used by the curated data tests: curated text
 * must not name an area of any kind (county, region or district) before the
 * area is visible at the point the text can show. Pure; the app never calls
 * it.
 */

/** Global order of the first main mission, where every region is visible. */
const FIRST_MISSION_ORDER = 1;

/** True when `text` contains the area's name or an alias as whole words, ignoring case and punctuation. */
export function namesArea(text: string, area: Area): boolean {
  const padded = ` ${normalizeAreaName(text)} `;
  return [area.name, ...(area.aliases ?? [])].some((variant) =>
    padded.includes(` ${normalizeAreaName(variant)} `),
  );
}

/**
 * Every place where curated text names an area earlier than the area is
 * visible. The earliest mission each kind of text can show at:
 *  - item title/how_to/location and aliases: its visible_after_mission,
 *  - optional mission title/note and aliases: its opens_after anchor,
 *  - chapter name: the chapter's first mission,
 *  - main mission title and gate `lost` entry: the first mission (a title can
 *    show as the unlock mission or next gate before it is reached, and the
 *    first gate shows from the start),
 *  - training rule line, challenge title and requirement: the entry's
 *    visible_after_mission (ADR 0012),
 *  - POI name, description, fee and aliases: its visible_after_mission
 *    (ADR 0018, ADR 0020),
 *  - trophy name and requirement: its visible_after_mission (ADR 0014),
 *  - collectible set name: its visible_after_mission (ADR 0016),
 *  - collectible spot location: the spot's own visible_after_mission (ADR 0023),
 *  - Romance level name/summary, raise and lower text and stakes lines, and
 *    Criminal profile tier moves/effects: the entry's visible_after_mission
 *    (ADR 0019).
 */
export function areaTextLeaks(data: CuratedData): string[] {
  const order = new Map(data.missions.map((m) => [m.slug, m.order]));
  const orderOf = (slug: string) => order.get(slug) ?? 0;
  const leaks: string[] = [];
  const check = (where: string, text: string, showsAt: number) => {
    for (const area of data.areas) {
      if (
        orderOf(area.visible_after_mission) > showsAt &&
        namesArea(text, area)
      ) {
        leaks.push(`${where} names ${area.name}`);
      }
    }
  };

  for (const item of data.items) {
    for (const text of itemTexts(item)) {
      check(`item ${item.id}`, text, orderOf(item.visible_after_mission));
    }
  }
  for (const o of data.optionalMissions) {
    for (const text of optionalTexts(o)) {
      check(`optional ${o.slug}`, text, o.opensOrder);
    }
  }
  for (const m of data.missions) {
    check(`mission ${m.slug}`, m.title, FIRST_MISSION_ORDER);
  }
  for (const c of data.chapters) {
    const first = data.missions.find((m) => m.chapter === c.slug);
    check(`chapter ${c.slug}`, c.title, first?.order ?? FIRST_MISSION_ORDER);
  }
  for (const gate of data.gates) {
    for (const entry of gate.lost) {
      check(`gate ${gate.mission} lost "${entry}"`, entry, FIRST_MISSION_ORDER);
    }
  }
  for (const t of trainingTexts(data.training)) {
    check(t.where, t.text, orderOf(t.visibleAfter));
  }
  for (const t of poiTexts(data.pois)) {
    check(t.where, t.text, orderOf(t.visibleAfter));
  }
  for (const t of trophyTexts(data.trophies)) {
    check(t.where, t.text, orderOf(t.visibleAfter));
  }
  for (const t of collectibleTexts(data.collectibles)) {
    check(t.where, t.text, orderOf(t.visibleAfter));
  }
  for (const t of spotTexts(data.collectibles)) {
    check(t.where, t.text, orderOf(t.visibleAfter));
  }
  for (const t of romanceTexts(data.romance)) {
    check(t.where, t.text, orderOf(t.visibleAfter));
  }
  for (const t of profileTexts(data.criminalProfile)) {
    check(t.where, t.text, orderOf(t.visibleAfter));
  }
  return leaks;
}
