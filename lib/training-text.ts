import { normalizeAreaName, trainingTexts, type CuratedData } from "./curated";

/**
 * The mission title text rule for training.yaml (ADR 0012), used by the curated
 * data tests: a rule, place or challenge's text must not name a main or
 * optional mission before it is visible. Unlike an item, a training entry has
 * no gate title to exempt. Same whole-word matching as lib/area-text.ts and
 * lib/item-text.ts. Pure; the app never calls it.
 */

/** True when `text` contains `title` as whole words, ignoring case and punctuation. */
function namesTitle(text: string, title: string): boolean {
  return ` ${normalizeAreaName(text)} `.includes(
    ` ${normalizeAreaName(title)} `,
  );
}

/**
 * Every place where training text names a main mission later than the entry's
 * visible_after_mission, or an optional mission that opens later (its
 * `opens_after` anchor).
 */
export function trainingMissionTitleLeaks(data: CuratedData): string[] {
  const order = new Map(data.missions.map((m) => [m.slug, m.order]));
  const orderOf = (slug: string) => order.get(slug) ?? 0;
  const leaks: string[] = [];
  for (const t of trainingTexts(data.training)) {
    const showsAt = orderOf(t.visibleAfter);
    for (const m of data.missions) {
      if (m.order > showsAt && namesTitle(t.text, m.title)) {
        leaks.push(`${t.where} names mission ${m.slug}`);
      }
    }
    for (const o of data.optionalMissions) {
      if (o.opensOrder > showsAt && namesTitle(t.text, o.title)) {
        leaks.push(`${t.where} names optional ${o.slug}`);
      }
    }
  }
  return leaks;
}
