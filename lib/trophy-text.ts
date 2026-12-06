import {
  normalizeAreaName,
  trophyTexts,
  type CuratedData,
  type Trophy,
} from "./curated";
import { chapterNameLeaks, missionTitleLeaks } from "./item-text";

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
  return missionTitleLeaks(trophyTexts(data.trophies), data);
}

/**
 * Every place where trophy text names a chapter title before the chapter's
 * first main mission (ADR 0002 shows a chapter's name from its first mission).
 * A chapter trophy is named after a chapter, and its gate is that chapter's
 * first mission or later, so its own name passes at its own gate.
 */
export function trophyChapterNameLeaks(data: CuratedData): string[] {
  return chapterNameLeaks(trophyTexts(data.trophies), data);
}

/** Words shared in a row at or above this length make a text a near copy. */
const NEAR_COPY_RUN = 4;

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
  // One form for money: "$100,000" and "100k" both become 100000.
  // An apostrophe joins its word ("Chicky's" is one word, not "chicky s").
  const plain = text
    .replace(/(\w)['’](\w)/g, "$1$2")
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .replace(/\b(\d+)k\b/gi, "$1000");
  // Hyphens already split ("north-east"); split the joined compass words the
  // same way so "northeast" and "north-east" are the same two words.
  const normalized = normalizeAreaName(plain).replace(
    /\b(north|south)(east|west)\b/g,
    "$1 $2",
  );
  if (normalized === "") return [];
  const out: string[] = [];
  for (const raw of normalized.split(" ")) {
    if (ARTICLES.has(raw)) continue;
    const word = NUMERAL.get(raw) ?? raw;
    const last = out[out.length - 1];
    // "twenty-five" is "twenty five" once punctuation is gone: join to "25".
    if (/^[2-9]0$/.test(last ?? "") && /^[1-9]$/.test(word)) {
      out[out.length - 1] = String(Number(last) + Number(word));
    } else {
      out.push(word);
    }
  }
  return out;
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

/** Words that carry no fact of their own, left out of the overlap check. */
const FUNCTION_WORDS = new Set([
  "at",
  "of",
  "on",
  "in",
  "to",
  "with",
  "for",
  "and",
  "as",
  "by",
  "from",
  "its",
  "your",
  "it",
  "you",
  "is",
  "be",
  "that",
  "then",
  "into",
]);

/** Share of a text's content words found in one line that makes it a copy. */
const NEAR_COPY_OVERLAP = 0.6;
/** ...provided they share at least this many content words. */
const NEAR_COPY_OVERLAP_MIN = 3;

/** Strips a trailing ing, ed or s, never leaving fewer than three letters. */
function stem(word: string): string {
  for (const suffix of ["ing", "ed", "s"]) {
    if (word.endsWith(suffix) && word.length - suffix.length >= 3) {
      return word.slice(0, -suffix.length);
    }
  }
  return word;
}

function contentWords(text: string): Set<string> {
  return new Set(
    words(text)
      .filter((w) => !FUNCTION_WORDS.has(w))
      .map(stem),
  );
}

/**
 * How many content words of `text` also appear in `line` (articles and
 * function words dropped, numerals and light stems matched, order ignored),
 * and what share of `text`'s content words that is.
 */
export function contentOverlap(
  text: string,
  line: string,
): { shared: number; ratio: number } {
  const own = contentWords(text);
  const other = contentWords(line);
  const shared = [...own].filter((w) => other.has(w)).length;
  return { shared, ratio: own.size === 0 ? 0 : shared / own.size };
}

/** Abbreviations whose full stop doesn't end a sentence ("Main St. north"). */
const ABBREVIATIONS = new Set([
  "st",
  "dr",
  "no",
  "mr",
  "mrs",
  "ms",
  "jr",
  "sr",
  "mt",
  "ft",
  "ave",
  "blvd",
  "rd",
  "ct",
  "vs",
]);

/** A line's sentences: split after ".", "!" or "?" and a space, not after an abbreviation. */
function sentences(line: string): string[] {
  const out: string[] = [];
  for (const part of line.split(/(?<=[.!?])\s+/)) {
    const last = out[out.length - 1];
    const word = last?.match(/(\w+)\.$/)?.[1]?.toLowerCase();
    if (word !== undefined && ABBREVIATIONS.has(word)) {
      out[out.length - 1] = `${last} ${part}`;
    } else {
      out.push(part);
    }
  }
  return out;
}

/**
 * The near-copy rule (the one #75 applied by hand): a text is a near copy of a
 * description line when they share a run of NEAR_COPY_RUN words, when a text of
 * three or more words lies wholly inside the line, or when at least
 * NEAR_COPY_OVERLAP of its content words (and at least NEAR_COPY_OVERLAP_MIN)
 * are in the line in any order, which catches reorders and one-word swaps.
 * `lines` maps a text's id to the description lines to compare it with. Shared
 * by trophy requirements and mission descriptions (lib/description-text.ts).
 *
 * With `perSentence` (spot lines, owner ruling 2026-12-04) the run and inside
 * checks still read the whole line, but the overlap ratio reads each of the
 * line's sentences alone: a short how-to shares most of its facts with a long
 * entry, and only a copy of one sentence is a copy.
 */
export function nearCopies(
  texts: { id: string; text: string }[],
  lines: Record<string, string[]>,
  options: { perSentence?: boolean } = {},
): { id: string; line: string }[] {
  const copies: { id: string; line: string }[] = [];
  for (const { id, text } of texts) {
    const own = words(text).length;
    for (const line of lines[id] ?? []) {
      const run = longestSharedRun(text, line);
      const overlaps = (options.perSentence ? sentences(line) : [line]).map(
        (part) => contentOverlap(text, part),
      );
      if (
        run >= NEAR_COPY_RUN ||
        (run === own && run >= 3) ||
        overlaps.some(
          (o) =>
            o.shared >= NEAR_COPY_OVERLAP_MIN && o.ratio >= NEAR_COPY_OVERLAP,
        )
      ) {
        copies.push({ id, line });
      }
    }
  }
  return copies;
}

/** Every trophy requirement that is a near copy of one of its `lines` (keyed by trophy id). */
export function trophyNearCopies(
  trophies: Trophy[],
  lines: Record<string, string[]>,
): string[] {
  return nearCopies(
    trophies.map((t) => ({ id: t.id, text: t.requirement })),
    lines,
  ).map((c) => `trophy ${c.id} requirement copies "${c.line}"`);
}
