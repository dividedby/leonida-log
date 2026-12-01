import {
  collectibleTexts,
  normalizeAreaName,
  poiTexts,
  profileTexts,
  romanceTexts,
  trainingTexts,
  trophyTexts,
  type CuratedData,
} from "./curated";

/**
 * The item title text rule (ADR 0002), used by the curated data tests: curated
 * text must not name an item's title before the item is visible at the point
 * the text can show. Same shape as the area text rule (lib/area-text.ts). Pure;
 * the app never calls it.
 */

/** Global order of the first main mission, where the first gate and every main mission title can already show. */
const FIRST_MISSION_ORDER = 1;

/** True when `text` contains `title` as whole words, ignoring case and punctuation. */
export function namesTitle(text: string, title: string): boolean {
  return ` ${normalizeAreaName(text)} `.includes(
    ` ${normalizeAreaName(title)} `,
  );
}

/**
 * Every place where curated text names an item's title earlier than the item
 * is visible. The earliest mission each kind of text can show at is the same
 * as for the area rule:
 *  - item title/how_to/location: its visible_after_mission,
 *  - optional mission title/note: its opens_after anchor,
 *  - chapter name: the chapter's first mission,
 *  - main mission title and gate `lost` entry: the first mission,
 *  - training rule line, challenge title and requirement: the entry's
 *    visible_after_mission (ADR 0012),
 *  - POI name, description and fee: its visible_after_mission (ADR 0018),
 *  - trophy name and requirement: its visible_after_mission (ADR 0014),
 *  - collectible set name: its visible_after_mission (ADR 0016),
 *  - Romance level name/summary, raise and lower text and stakes lines, and
 *    Criminal profile tier moves/effects: the entry's visible_after_mission
 *    (ADR 0019).
 * An item naming itself (same order) is fine.
 */
export function itemTitleLeaks(data: CuratedData): string[] {
  const order = new Map(data.missions.map((m) => [m.slug, m.order]));
  const orderOf = (slug: string) => order.get(slug) ?? 0;
  const leaks: string[] = [];
  const check = (where: string, text: string, showsAt: number) => {
    for (const item of data.items) {
      if (
        orderOf(item.visible_after_mission) > showsAt &&
        namesTitle(text, item.title)
      ) {
        leaks.push(`${where} names item ${item.id}`);
      }
    }
  };

  for (const item of data.items) {
    check(
      `item ${item.id}`,
      `${item.title} ${item.how_to} ${item.location ?? ""}`,
      orderOf(item.visible_after_mission),
    );
  }
  for (const o of data.optionalMissions) {
    check(`optional ${o.slug}`, `${o.title} ${o.note ?? ""}`, o.opensOrder);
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
  for (const t of romanceTexts(data.romance)) {
    check(t.where, t.text, orderOf(t.visibleAfter));
  }
  for (const t of profileTexts(data.criminalProfile)) {
    check(t.where, t.text, orderOf(t.visibleAfter));
  }
  return leaks;
}

/** A main mission's global order by slug (0 when unknown). */
export function missionOrderOf(data: CuratedData): (slug: string) => number {
  const order = new Map(data.missions.map((m) => [m.slug, m.order]));
  return (slug) => order.get(slug) ?? 0;
}

/**
 * Every place where gated text names a chapter title before the chapter's
 * first main mission (ADR 0002 shows a chapter's name from its first mission).
 */
export function chapterNameLeaks(
  texts: { where: string; text: string; visibleAfter: string }[],
  data: CuratedData,
): string[] {
  const orderOf = missionOrderOf(data);
  const leaks: string[] = [];
  for (const t of texts) {
    const showsAt = orderOf(t.visibleAfter);
    for (const c of data.chapters) {
      const first = data.missions.find((m) => m.chapter === c.slug);
      if (first && first.order > showsAt && namesTitle(t.text, c.title)) {
        leaks.push(`${t.where} names chapter ${c.slug}`);
      }
    }
  }
  return leaks;
}

/**
 * Every place where gated text names a trophy that is hidden at the text's
 * gate (ADR 0014: a trophy's name shows only once it is visible). A trophy the
 * player can already see may be named.
 */
export function trophyNameLeaks(
  texts: { where: string; text: string; visibleAfter: string }[],
  data: CuratedData,
): string[] {
  const orderOf = missionOrderOf(data);
  const leaks: string[] = [];
  for (const t of texts) {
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
 * Every place where gated text names a main mission later than the text's
 * visible_after_mission, or an optional mission that opens later (its
 * `opens_after` anchor). A text's `ownGate` is exempt, as an item may name its
 * own gate (ADR 0002). Shared by the training, trophy and romance text rules.
 */
export function missionTitleLeaks(
  texts: {
    where: string;
    text: string;
    visibleAfter: string;
    /** A main mission the text may name whatever its order: the entry's own gate. */
    ownGate?: string;
  }[],
  data: CuratedData,
): string[] {
  const orderOf = missionOrderOf(data);
  const leaks: string[] = [];
  for (const t of texts) {
    const showsAt = orderOf(t.visibleAfter);
    for (const m of data.missions) {
      if (
        m.order > showsAt &&
        m.slug !== t.ownGate &&
        namesTitle(t.text, m.title)
      ) {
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
