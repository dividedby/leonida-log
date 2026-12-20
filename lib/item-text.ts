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

/** A mission's title and its title words (ADR 0002, amended 2026-12-20): what text may not name before it shows. */
export function titleNames(m: { title: string; titleWords?: string[] }) {
  return [m.title, ...(m.titleWords ?? [])];
}

/** A main mission's names: its title, title words and aliases (ADR 0020, amended 2026-12-04). */
export function missionNames(m: {
  title: string;
  titleWords?: string[];
  aliases?: string[];
}) {
  return [...titleNames(m), ...(m.aliases ?? [])];
}

/**
 * Every place where curated text names an item's title earlier than the item
 * is visible. The earliest mission each kind of text can show at is the same
 * as for the area rule:
 *  - item title/how_to/location and aliases: its visible_after_mission,
 *  - optional mission title/note and aliases: its opens_after anchor,
 *  - chapter name: the chapter's first mission,
 *  - main mission title and gate `lost` entry: the first mission,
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

/**
 * Every item text (title, how_to, location and each alias, ADR 0020) that
 * contains the title, a title word or an alias of a main mission after the item's
 * visible_after_mission, except the item's own gate, or one of `extra` (off-list objective titles the
 * data tests add). A plain substring of the normalised text, stricter than the
 * whole-word rules above.
 */
export function itemMissionTitleLeaks(
  data: CuratedData,
  extra: string[] = [],
): string[] {
  const orderOf = missionOrderOf(data);
  const leaks: string[] = [];
  for (const item of data.items) {
    const visible = orderOf(item.visible_after_mission);
    const banned = [
      ...data.missions
        .filter((m) => m.order > visible && m.slug !== item.before_gate)
        .flatMap(missionNames),
      ...extra,
    ];
    for (const text of itemTexts(item)) {
      const norm = normalizeAreaName(text);
      for (const title of banned) {
        if (norm.includes(normalizeAreaName(title))) {
          leaks.push(`${item.id} names ${title}`);
        }
      }
    }
  }
  return leaks;
}

/**
 * Every item text (aliases included) that contains the title or a title word
 * of an optional mission that opens after the item's visible_after_mission.
 */
export function itemOptionalNameLeaks(data: CuratedData): string[] {
  const orderOf = missionOrderOf(data);
  const leaks: string[] = [];
  for (const item of data.items) {
    const visible = orderOf(item.visible_after_mission);
    for (const text of itemTexts(item)) {
      const norm = normalizeAreaName(text);
      for (const o of data.optionalMissions) {
        if (
          o.opensOrder > visible &&
          titleNames(o).some((n) => norm.includes(normalizeAreaName(n)))
        ) {
          leaks.push(`${item.id} names ${o.title}`);
        }
      }
    }
  }
  return leaks;
}

/**
 * Every optional mission text (title, note and each alias, ADR 0020) that
 * contains the title, a title word or an alias of a main mission after its `opens_after`
 * anchor, except the first gate at or after its `closes_at` (the mission it is bound to), or
 * one of `extra`.
 */
export function optionalMissionTitleLeaks(
  data: CuratedData,
  extra: string[] = [],
): string[] {
  const leaks: string[] = [];
  for (const o of data.optionalMissions) {
    const gate = data.gates.find(
      (g) => o.closesOrder !== null && g.order >= o.closesOrder,
    );
    const banned = [
      ...data.missions
        .filter((m) => m.order > o.opensOrder && m.slug !== gate?.mission)
        .flatMap(missionNames),
      ...extra,
    ];
    for (const text of optionalTexts(o)) {
      const norm = normalizeAreaName(text);
      for (const title of banned) {
        if (norm.includes(normalizeAreaName(title))) {
          leaks.push(`${o.slug} names ${title}`);
        }
      }
    }
  }
  return leaks;
}

/**
 * Every optional mission text (title, note and each alias, ADR 0020) that
 * contains the title or a title word of another optional mission that opens after its own
 * `opens_after` anchor, as the item rule above does for items.
 */
export function optionalMissionOptionalNameLeaks(data: CuratedData): string[] {
  const leaks: string[] = [];
  for (const o of data.optionalMissions) {
    for (const text of optionalTexts(o)) {
      const norm = normalizeAreaName(text);
      for (const other of data.optionalMissions) {
        if (
          other.opensOrder > o.opensOrder &&
          titleNames(other).some((n) => norm.includes(normalizeAreaName(n)))
        ) {
          leaks.push(`${o.slug} names ${other.title}`);
        }
      }
    }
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

/** An item's texts (aliases included) at its gate, as the shared rules read them. */
function itemGatedTexts(data: CuratedData) {
  return data.items.flatMap((item) =>
    itemTexts(item).map((text) => ({
      where: `item ${item.id}`,
      text,
      visibleAfter: item.visible_after_mission,
    })),
  );
}

/** An optional mission's texts (aliases included) at its `opens_after` anchor. */
function optionalGatedTexts(data: CuratedData) {
  return data.optionalMissions.flatMap((o) =>
    optionalTexts(o).map((text) => ({
      where: `optional ${o.slug}`,
      text,
      visibleAfter: o.opensAnchor,
    })),
  );
}

/** Every item text or alias that names a chapter before its first main mission. */
export function itemChapterNameLeaks(data: CuratedData): string[] {
  return chapterNameLeaks(itemGatedTexts(data), data);
}

/** Every item text or alias that names a trophy hidden at the item's gate. */
export function itemTrophyNameLeaks(data: CuratedData): string[] {
  return trophyNameLeaks(itemGatedTexts(data), data);
}

/** Every optional mission title, note or alias that names a chapter before its first main mission. */
export function optionalChapterNameLeaks(data: CuratedData): string[] {
  return chapterNameLeaks(optionalGatedTexts(data), data);
}

/** Every optional mission title, note or alias that names a trophy hidden at its anchor. */
export function optionalTrophyNameLeaks(data: CuratedData): string[] {
  return trophyNameLeaks(optionalGatedTexts(data), data);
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
        missionNames(m).some((name) => namesTitle(t.text, name))
      ) {
        leaks.push(`${t.where} names mission ${m.slug}`);
      }
    }
    for (const o of data.optionalMissions) {
      if (
        o.opensOrder > showsAt &&
        titleNames(o).some((name) => namesTitle(t.text, name))
      ) {
        leaks.push(`${t.where} names optional ${o.slug}`);
      }
    }
  }
  return leaks;
}
