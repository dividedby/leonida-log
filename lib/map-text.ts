import type { CuratedData } from "./curated";

/**
 * The map's locked-wording rule (ADR 0010, ADR 0023): the map and its area
 * sheets show no LockedRow and no locked count, so no page may say "unlock" or
 * "locked". The map page tests match rendered markup against this one pattern;
 * `areaSheetLockWords` runs it over the curated texts those pages print, so a
 * bad line fails the curated data tests instead of a page sweep. Pure; the app
 * never calls it.
 */
export const AREA_SHEET_LOCK_WORDS = /unlock|locked/i;

/**
 * Every curated text the map and an area sheet print that matches
 * `AREA_SHEET_LOCK_WORDS`: area names, mission and optional mission titles
 * (the eyebrow, the checklist rows), item titles, a spot's location and its
 * set's name, and a POI's name and fee, plus an easter egg's description (its
 * spoiler bar; other descriptions are not on a sheet). Item how_to, aliases and
 * the other POI text never render there.
 */
export function areaSheetLockWords(data: CuratedData): string[] {
  const texts: { where: string; text: string }[] = [
    ...data.areas.map((a) => ({ where: `area ${a.slug}`, text: a.name })),
    ...data.missions.map((m) => ({
      where: `mission ${m.slug}`,
      text: m.title,
    })),
    ...data.optionalMissions.map((o) => ({
      where: `optional ${o.slug}`,
      text: o.title,
    })),
    ...data.items.map((i) => ({ where: `item ${i.id}`, text: i.title })),
    ...data.pois.flatMap((p) =>
      [
        p.name,
        p.fee,
        p.kind === "easter-egg" ? p.description : undefined,
      ].flatMap((text) =>
        text === undefined ? [] : [{ where: `poi ${p.id}`, text }],
      ),
    ),
    ...data.collectibles.flatMap((s) => [
      { where: `set ${s.id}`, text: s.name },
      ...(s.spots ?? []).map((p) => ({
        where: `spot ${p.id}`,
        text: p.location,
      })),
    ]),
  ];
  return texts.flatMap(({ where, text }) => {
    const found = AREA_SHEET_LOCK_WORDS.exec(text);
    return found ? [`${where} says "${found[0]}"`] : [];
  });
}
