import type { CuratedData, Mission } from "./curated";
import { namesArea } from "./area-text";
import {
  missionNames,
  missionOrderOf,
  namesTitle,
  titleNames,
} from "./item-text";
import { nearCopies } from "./trophy-text";

/**
 * The text rules for main mission descriptions (ADR 0022), used by the curated
 * data tests. The picker shows a description for the selected mission of any
 * chapter the user opens, so it must be safe from the very first mission: it
 * names no chapter, no main mission outside its own chapter or later than
 * itself in it, and no area, item, optional mission, POI, trophy or
 * collectible set (nor an alias of one) that is not visible at the first
 * mission. Same whole-word
 * matching as the other text rules. Not covered here, and a hand review: that
 * the text implies no death, arrest, injury or absence. Pure; the app never
 * calls it.
 */

/** Global order of the first main mission, where the rules read every description. */
const FIRST_MISSION_ORDER = 1;

/** Every place where a mission's description names something it must not. */
export function descriptionLeaks(data: CuratedData): string[] {
  const orderOf = missionOrderOf(data);
  const hidden = (slug: string) => orderOf(slug) > FIRST_MISSION_ORDER;
  const leaks: string[] = [];
  for (const m of data.missions) {
    const text = m.description;
    if (text === null) continue;
    const where = `mission ${m.slug} description`;
    for (const other of data.missions) {
      const allowed =
        other.chapter === m.chapter && other.chapterOrder <= m.chapterOrder;
      if (!allowed && titleNames(other).some((n) => namesTitle(text, n))) {
        leaks.push(`${where} names mission ${other.slug}`);
      }
    }
    for (const c of data.chapters) {
      if (namesTitle(text, c.title))
        leaks.push(`${where} names chapter ${c.slug}`);
    }
    for (const a of data.areas) {
      if (hidden(a.visible_after_mission) && namesArea(text, a)) {
        leaks.push(`${where} names area ${a.slug}`);
      }
    }
    for (const i of data.items) {
      if (
        hidden(i.visible_after_mission) &&
        [i.title, ...(i.aliases ?? [])].some((n) => namesTitle(text, n))
      ) {
        leaks.push(`${where} names item ${i.id}`);
      }
    }
    for (const o of data.optionalMissions) {
      if (
        o.opensOrder > FIRST_MISSION_ORDER &&
        [...titleNames(o), ...(o.aliases ?? [])].some((n) =>
          namesTitle(text, n),
        )
      ) {
        leaks.push(`${where} names optional ${o.slug}`);
      }
    }
    for (const p of data.pois) {
      if (
        hidden(p.visible_after_mission) &&
        [p.name, ...(p.aliases ?? [])].some((n) => namesTitle(text, n))
      ) {
        leaks.push(`${where} names poi ${p.id}`);
      }
    }
    for (const t of data.trophies) {
      if (hidden(t.visible_after_mission) && namesTitle(text, t.name)) {
        leaks.push(`${where} names trophy ${t.id}`);
      }
    }
    for (const s of data.collectibles) {
      if (hidden(s.visible_after_mission) && namesTitle(text, s.name)) {
        leaks.push(`${where} names set ${s.id}`);
      }
    }
  }
  return leaks;
}

/**
 * The texts of a main mission that search matches and a result shows once the
 * mission is reached (ADR 0020, amended 2026-12-04): its description and each
 * alias on its own, so a phrase never spans two aliases.
 */
function missionSearchTexts(m: Mission): string[] {
  return [
    ...(m.description === null ? [] : [m.description]),
    ...(m.aliases ?? []),
  ];
}

/**
 * Every place where a main mission's description or alias names something
 * hidden at that mission's own position, which is the earliest search can show
 * it: a later main mission (its title or an alias), an optional mission that
 * opens later, a chapter whose first mission is later, and an area, item, POI,
 * trophy or collectible set that is not yet visible. The description rule
 * above is stricter (it reads from the first mission), so this one adds the
 * aliases, which a mission's own chapter may not need to hide.
 */
export function missionSearchTextLeaks(data: CuratedData): string[] {
  const orderOf = missionOrderOf(data);
  const leaks: string[] = [];
  const namesAny = (text: string, names: string[]) =>
    names.some((n) => namesTitle(text, n));
  for (const m of data.missions) {
    for (const text of missionSearchTexts(m)) {
      const where = `mission ${m.slug}`;
      for (const other of data.missions) {
        if (other.order > m.order && namesAny(text, missionNames(other))) {
          leaks.push(`${where} names mission ${other.slug}`);
        }
      }
      for (const o of data.optionalMissions) {
        if (
          o.opensOrder > m.order &&
          namesAny(text, [...titleNames(o), ...(o.aliases ?? [])])
        ) {
          leaks.push(`${where} names optional ${o.slug}`);
        }
      }
      for (const c of data.chapters) {
        const first = data.missions.find((x) => x.chapter === c.slug);
        if (
          first !== undefined &&
          first.order > m.order &&
          namesTitle(text, c.title)
        ) {
          leaks.push(`${where} names chapter ${c.slug}`);
        }
      }
      for (const a of data.areas) {
        if (orderOf(a.visible_after_mission) > m.order && namesArea(text, a)) {
          leaks.push(`${where} names area ${a.slug}`);
        }
      }
      for (const i of data.items) {
        if (
          orderOf(i.visible_after_mission) > m.order &&
          namesAny(text, [i.title, ...(i.aliases ?? [])])
        ) {
          leaks.push(`${where} names item ${i.id}`);
        }
      }
      for (const p of data.pois) {
        if (
          orderOf(p.visible_after_mission) > m.order &&
          namesAny(text, [p.name, ...(p.aliases ?? [])])
        ) {
          leaks.push(`${where} names poi ${p.id}`);
        }
      }
      for (const t of data.trophies) {
        if (
          orderOf(t.visible_after_mission) > m.order &&
          namesTitle(text, t.name)
        ) {
          leaks.push(`${where} names trophy ${t.id}`);
        }
      }
      for (const s of data.collectibles) {
        if (
          orderOf(s.visible_after_mission) > m.order &&
          namesTitle(text, s.name)
        ) {
          leaks.push(`${where} names set ${s.id}`);
        }
      }
    }
  }
  return leaks;
}

/**
 * Every description that is a near copy of one of its `lines` (keyed by
 * mission slug), by the trophy requirement rule (lib/trophy-text.ts).
 */
export function descriptionNearCopies(
  data: CuratedData,
  lines: Record<string, string[]>,
): string[] {
  const described = data.missions.filter(
    (m): m is Mission & { description: string } => m.description !== null,
  );
  return nearCopies(
    described.map((m) => ({ id: m.slug, text: m.description })),
    lines,
  ).map((c) => `mission ${c.id} description copies "${c.line}"`);
}
