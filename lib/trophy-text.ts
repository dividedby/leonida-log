import {
  normalizeAreaName,
  trophyTexts,
  type CuratedData,
  type Trophy,
} from "./curated";
import { namesTitle } from "./item-text";

/**
 * The text rules for trophies.yaml (ADR 0014), used by the curated data tests:
 * a trophy's name and requirement must not name a main or optional mission, or
 * a chapter, before the trophy is visible, and a requirement must be in our
 * own words. The item text rule and the area-name rule cover the same text
 * (lib/item-text.ts, lib/area-text.ts). Same whole-word matching. Pure; the app
 * never calls it.
 */

/**
 * Every place where trophy text names a main mission later than the trophy's
 * visible_after_mission, or an optional mission that opens later (its
 * `opens_after` anchor). A trophy awarded by a mission may name it.
 */
export function trophyMissionTitleLeaks(data: CuratedData): string[] {
  const order = new Map(data.missions.map((m) => [m.slug, m.order]));
  const orderOf = (slug: string) => order.get(slug) ?? 0;
  const leaks: string[] = [];
  for (const t of trophyTexts(data.trophies)) {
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

/**
 * Every place where trophy text names a chapter title before the chapter's
 * first main mission (ADR 0002 shows a chapter's name from its first mission).
 * A chapter trophy is named after a chapter, and its gate is that chapter's
 * first mission or later, so its own name passes at its own gate.
 */
export function trophyChapterNameLeaks(data: CuratedData): string[] {
  const order = new Map(data.missions.map((m) => [m.slug, m.order]));
  const orderOf = (slug: string) => order.get(slug) ?? 0;
  const leaks: string[] = [];
  for (const t of trophyTexts(data.trophies)) {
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

/** Words shared in a row at or above this length make a requirement a near copy. */
export const NEAR_COPY_RUN = 4;

const NUMBER_WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
  "twenty",
];
const TENS_WORDS = [
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
];
const NUMERAL = new Map<string, string>([
  ...NUMBER_WORDS.map((w, i): [string, string] => [w, String(i)]),
  ...TENS_WORDS.map((w, i): [string, string] => [w, String((i + 3) * 10)]),
  ["hundred", "100"],
]);
const ARTICLES = new Set(["a", "an", "the"]);

/**
 * A text's words for matching: normalised like area names, number words (zero
 * to twenty, the tens and hundred) turned into numerals, and articles dropped,
 * so swapping "ten" for "10" or "the" for "a" cannot hide a copy.
 */
function words(text: string): string[] {
  const normalized = normalizeAreaName(text);
  if (normalized === "") return [];
  return normalized
    .split(" ")
    .filter((w) => !ARTICLES.has(w))
    .map((w) => NUMERAL.get(w) ?? w);
}

/**
 * The longest run of consecutive words two texts share, ignoring case and
 * punctuation.
 */
export function longestSharedRun(a: string, b: string): number {
  const x = words(a);
  const y = words(b);
  let best = 0;
  let previous = new Array<number>(y.length + 1).fill(0);
  for (let i = 1; i <= x.length; i++) {
    const row = new Array<number>(y.length + 1).fill(0);
    for (let j = 1; j <= y.length; j++) {
      if (x[i - 1] === y[j - 1]) {
        row[j] = previous[j - 1] + 1;
        best = Math.max(best, row[j]);
      }
    }
    previous = row;
  }
  return best;
}

/**
 * The near-copy rule (the one #75 applied by hand): a requirement is a near
 * copy of a description line when they share a run of NEAR_COPY_RUN words, or
 * when a requirement of three or more words lies wholly inside the line.
 * `lines` maps a trophy id to the description lines to compare it with.
 */
export function trophyNearCopies(
  trophies: Trophy[],
  lines: Record<string, string[]>,
): string[] {
  const copies: string[] = [];
  for (const t of trophies) {
    const own = words(t.requirement).length;
    for (const line of lines[t.id] ?? []) {
      const run = longestSharedRun(t.requirement, line);
      if (run >= NEAR_COPY_RUN || (run === own && run >= 3)) {
        copies.push(`trophy ${t.id} requirement copies "${line}"`);
      }
    }
  }
  return copies;
}
