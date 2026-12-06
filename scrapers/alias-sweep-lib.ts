import type { CuratedData } from "../lib/curated";
import { normalize } from "../lib/normalize";

/**
 * Candidate alias names from the titles of an entry's sources (ADR 0020,
 * docs/plans/v8.md step 2). A guide's title often names a place or thing the
 * entry's own text doesn't ("Laptop Password and Auntie's Place La Perle
 * Location"). This is a noisy n-gram heuristic: it only lists, review by a
 * person is the one filter and nothing is applied automatically.
 */

/** Words that, when capitalised, never start or sit in a candidate: they break a run. */
const STOP_WORDS = new Set([
  // outlets
  "ign",
  "powerpyx",
  "gtabase",
  "gtaboom",
  "keengamer",
  "vgc",
  "game8",
  "gamewith",
  "beebom",
  "polygon",
  "dexerto",
  "gamespot",
  "psnprofiles",
  "reddit",
  "youtube",
  "wiki",
  // generic guide words
  "walkthrough",
  "guide",
  "guides",
  "mission",
  "missions",
  "location",
  "locations",
  "chapter",
  "missables",
  "checklist",
  "complete",
  "all",
  "every",
  "best",
  "list",
  "tips",
  "where",
  "what",
  "how",
  "find",
  // the game
  "gta",
  "vi",
  "leonida",
  "jason",
  "lucia",
]);

/** The same for phrases, as normalised words. */
const STOP_PHRASES = [
  "how to",
  "grand theft auto",
  "vice city",
  "game rant",
  "rock paper shotgun",
  "field guide",
  "gta 6",
].map((p) => p.split(" "));

/** Lowercase words a run may contain between capitalised ones, never at its ends. */
const JOINERS = new Set(["of", "the", "and"]);

const MAX_WORDS = 4;

/** Punctuation that ends a run: a comma, a dash between words, brackets, a sentence stop. */
const SEGMENT_BREAK = /[,;:!?()[\]{}"“”|…–—/&+]|\s-\s|\.(?=\s|$)/;

type Kind = "cap" | "joiner" | "break";

interface Token {
  word: string;
  kind: Kind;
}

/** The title without its outlet prefix: the text up to the first colon, if any. */
export function stripOutlet(title: string): string {
  const colon = title.indexOf(":");
  return (colon === -1 ? title : title.slice(colon + 1)).trim();
}

function tokensOf(segment: string): Token[] {
  const words = segment
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
    .filter((w) => w !== "");
  const norm = words.map((w) => normalize(w));
  const inPhrase = new Array<boolean>(words.length).fill(false);
  for (const phrase of STOP_PHRASES) {
    for (let i = 0; i + phrase.length <= words.length; i++) {
      if (phrase.every((p, j) => norm[i + j] === p)) {
        for (let j = 0; j < phrase.length; j++) inPhrase[i + j] = true;
      }
    }
  }
  return words.map((word, i): Token => {
    const lower = word.toLowerCase();
    if (inPhrase[i] || STOP_WORDS.has(norm[i])) return { word, kind: "break" };
    if (JOINERS.has(lower)) return { word, kind: "joiner" };
    return { word, kind: /^\p{Lu}/u.test(word) ? "cap" : "break" };
  });
}

/** Runs of capitalised words (joiners inside, never at the ends). */
function runsOf(tokens: Token[]): string[][] {
  const runs: string[][] = [];
  let run: Token[] = [];
  const flush = () => {
    while (run.length > 0 && run[run.length - 1].kind === "joiner") run.pop();
    if (run.length > 0) runs.push(run.map((t) => t.word));
    run = [];
  };
  for (const token of tokens) {
    if (token.kind === "break") flush();
    else if (token.kind === "joiner" && run.length === 0) continue;
    else run.push(token);
  }
  flush();
  return runs;
}

/**
 * The 1 to 4 word windows of every run in the title (outlet prefix removed),
 * as written, in title order, keeping only the maximal ones: a window that a
 * longer window of the same title contains is dropped and counted in
 * `subWindows`. A window starts and ends on a capitalised word.
 */
export function candidatesFromTitle(title: string): {
  candidates: string[];
  subWindows: number;
} {
  const all = windowsOf(title);
  const padded = all.map((w) => ` ${normalize(w)} `);
  const candidates = all.filter(
    (_, i) =>
      !padded.some(
        (other, j) =>
          j !== i &&
          other.length > padded[i].length &&
          other.includes(padded[i]),
      ),
  );
  return { candidates, subWindows: all.length - candidates.length };
}

/** Every distinct window, as written, in title order. */
function windowsOf(title: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const segment of stripOutlet(title).split(SEGMENT_BREAK)) {
    for (const run of runsOf(tokensOf(segment))) {
      for (let start = 0; start < run.length; start++) {
        if (JOINERS.has(run[start].toLowerCase())) continue;
        for (
          let len = 1;
          len <= MAX_WORDS && start + len <= run.length;
          len++
        ) {
          const last = run[start + len - 1];
          if (JOINERS.has(last.toLowerCase())) continue;
          const window = run.slice(start, start + len).join(" ");
          const key = normalize(window);
          if (seen.has(key)) continue;
          seen.add(key);
          out.push(window);
        }
      }
    }
  }
  return out;
}

export type SweepKind = "item" | "optional mission" | "poi";

export interface SweepCandidate {
  /** As written in the first source title that gave it. */
  candidate: string;
  /** The full title of that source. */
  sourceTitle: string;
  /** How many of the entry's sources name it. */
  sourceCount: number;
}

export interface SweepEntry {
  kind: SweepKind;
  id: string;
  /** The entry's title or name, for the reader. */
  label: string;
  sourceTotal: number;
  candidates: SweepCandidate[];
}

export type SweepInput = Pick<
  CuratedData,
  | "items"
  | "optionalMissions"
  | "pois"
  | "chapters"
  | "missions"
  | "areas"
  | "trophies"
  | "collectibles"
>;

/** What each rule dropped, counted per source title and candidate. */
export interface SweepDropped {
  /** Windows a longer window of the same title contains. */
  subWindows: number;
  /** Names of other curated things (missions, chapters, areas, trophies, sets, POIs, items). */
  crossRefs: number;
}

export interface SweepResult {
  entries: SweepEntry[];
  dropped: SweepDropped;
}

/** Normalised names of every curated thing a source title may be naming instead of the entry. */
function otherNames(data: SweepInput): Set<string> {
  const names = [
    ...data.missions.map((m) => m.title),
    ...data.optionalMissions.map((o) => o.title),
    ...data.chapters.map((c) => c.title),
    ...data.areas.flatMap((a) => [a.name, ...(a.aliases ?? [])]),
    ...data.trophies.map((t) => t.name),
    ...data.collectibles.map((c) => c.name),
    ...data.pois.map((p) => p.name),
    ...data.items.map((i) => i.title),
  ];
  return new Set(names.map((n) => normalize(n)));
}

interface Subject {
  kind: SweepKind;
  id: string;
  label: string;
  /** Every text of the entry a candidate may already be in. */
  texts: (string | undefined)[];
  aliases: readonly string[] | undefined;
  sources: readonly { title: string }[];
}

function subjectsOf(data: SweepInput): Subject[] {
  return [
    ...data.items.map((i): Subject => ({
      kind: "item",
      id: i.id,
      label: i.title,
      texts: [i.title, i.how_to, i.location],
      aliases: i.aliases,
      sources: i.sources,
    })),
    ...data.optionalMissions.map((o): Subject => ({
      kind: "optional mission",
      id: o.slug,
      label: o.title,
      texts: [o.title, o.note],
      aliases: o.aliases,
      sources: o.sources,
    })),
    ...data.pois.map((p): Subject => ({
      kind: "poi",
      id: p.id,
      label: p.name,
      texts: [p.name, p.description],
      aliases: p.aliases,
      sources: p.sources,
    })),
  ];
}

/**
 * The candidates for every item, optional mission and POI, in curated order
 * (items, optional missions, POIs). Per source title only the maximal windows
 * are kept; then a candidate is dropped when its normalised form is a
 * whole-word run in the entry's own normalised text or aliases, or equals the
 * whole normalised name of another curated thing (a cross-reference, not
 * another name for this entry). Entries with no candidates are left out.
 */
export function sweepAliases(data: SweepInput): SweepResult {
  const entries: SweepEntry[] = [];
  const dropped: SweepDropped = { subWindows: 0, crossRefs: 0 };
  const others = otherNames(data);
  for (const s of subjectsOf(data)) {
    const own = [...s.texts, ...(s.aliases ?? [])]
      .filter((t): t is string => t !== undefined)
      .map((t) => ` ${normalize(t)} `);
    const found = new Map<string, SweepCandidate>();
    for (const source of s.sources) {
      const { candidates, subWindows } = candidatesFromTitle(source.title);
      dropped.subWindows += subWindows;
      for (const candidate of candidates) {
        const key = normalize(candidate);
        if (key === "" || own.some((t) => t.includes(` ${key} `))) continue;
        if (others.has(key)) {
          dropped.crossRefs += 1;
          continue;
        }
        const seen = found.get(key);
        if (seen) seen.sourceCount += 1;
        else
          found.set(key, {
            candidate,
            sourceTitle: source.title,
            sourceCount: 1,
          });
      }
    }
    if (found.size === 0) continue;
    entries.push({
      kind: s.kind,
      id: s.id,
      label: s.label,
      sourceTotal: s.sources.length,
      // Stable sort: ties keep the order they first appeared in.
      candidates: [...found.values()].sort(
        (a, b) => b.sourceCount - a.sourceCount,
      ),
    });
  }
  return { entries, dropped };
}

/** The report text: a summary line, then each entry with its candidates. */
export function formatSweep({ entries, dropped }: SweepResult): string {
  const total = entries.reduce((n, e) => n + e.candidates.length, 0);
  const lines = [
    `# Alias sweep: ${total} candidates for ${entries.length} entries`,
    "",
    `Dropped: ${dropped.subWindows} windows inside a longer window of the same title, ${dropped.crossRefs} names of other curated things.`,
    "",
    "Noisy by design: review is the only filter, nothing here is applied. Each line: candidate | source title it came from | sources naming it.",
  ];
  for (const e of entries) {
    lines.push("", `## ${e.kind} ${e.id}: ${e.label}`);
    for (const c of e.candidates) {
      lines.push(
        `- ${c.candidate} | ${c.sourceTitle} | ${c.sourceCount} of ${e.sourceTotal}`,
      );
    }
  }
  return lines.join("\n") + "\n";
}
