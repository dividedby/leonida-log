import { CATEGORIES, type CuratedData } from "../curated";
import {
  closesIn,
  isAreaVisible,
  isMissionReached,
  isPoiVisible,
  isSpotVisible,
  isTickable,
  isTrainingVisible,
  isVisible,
} from "../gates";

/**
 * The reference data set of the no-oracle tests (ADR 0015): the same data with
 * no hidden text at all. Hidden items, unopened optional missions and unreached
 * areas are removed. Later main missions and unreached chapters stay as
 * structure (slug, order, chapter, chapterOrder, missionCount) because the
 * countdown and "Soon lost" chips on visible rows are computed from them, but
 * their titles are replaced, so no code path can read a hidden title from the
 * reference. Gates after the next one keep their mission and order, but their
 * `lost` entries and sources are replaced too: only the next gate's list is ever
 * shown. A later mission also loses its description and aliases, which search
 * reads for a reached mission only (ADR 0020, amended 2026-12-04), and its title
 * words, which only the text rules read (ADR 0002, amended 2026-12-20). The slugs of later missions and unreached chapters are renamed too
 * (`mission-12`, `chapter-3`), everywhere they appear, because the real slugs
 * are the titles in kebab case. Trophies and training, which search does not
 * read, are emptied, and so are Romance and the Criminal profile (ADR 0019),
 * which search does not read either. Collectible sets (ADR 0016) are read only
 * through their spots (ADR 0023): a set stays only while it is visible and has
 * a visible spot, and keeps those spots alone. Points
 * of interest are searched (ADR 0020): the visible ones stay (reached
 * `visible_after_mission` and a reached area) with a later `lost_at_mission`
 * renamed like the other later slugs, and the hidden ones are removed. The
 * stakes block must stay an object, so it
 * becomes an empty one: its id, before_gate and lost_at_mission (later
 * missions' slugs) would otherwise survive.
 * Written against orders directly, not the gates it checks.
 *
 * Keep this a redaction and not a filter: a page that reads a later mission's
 * title behaves the same on the full data and on a filtered copy, so only the
 * replaced titles let the comparison see it.
 */
export function withoutHidden(data: CuratedData, current: string): CuratedData {
  const order = new Map(data.missions.map((m) => [m.slug, m.order]));
  const at = order.get(current)!;
  const reached = (mission: string) => order.get(mission)! <= at;
  const chapterSlug = data.missions.find((m) => m.slug === current)!.chapter;
  const chapterAt = data.chapters.find((c) => c.slug === chapterSlug)!.order;
  const nextAt = laterGateFrom(data, at);
  const areaGate = new Map(
    data.areas.map((a) => [a.slug, a.visible_after_mission]),
  );
  const renamed = new Map<string, string>([
    ...data.missions
      .filter((m) => m.order > at)
      .map((m): [string, string] => [m.slug, `mission-${m.order}`]),
    ...data.chapters
      .filter((c) => c.order > chapterAt)
      .map((c): [string, string] => [c.slug, `chapter-${c.order}`]),
  ]);
  const reachedArea = (slug: string | undefined) =>
    slug === undefined || reached(areaGate.get(slug) ?? "");
  const r = (slug: string) => renamed.get(slug) ?? slug;
  const rOpt = (slug: string | undefined) =>
    slug === undefined ? undefined : r(slug);
  return {
    ...data,
    missions: data.missions.map((m) => {
      if (m.order <= at) return m;
      return {
        ...m,
        aliases: undefined,
        titleWords: undefined,
        slug: r(m.slug),
        chapter: r(m.chapter),
        title: `Mission ${m.order}`,
        description: null,
      };
    }),
    chapters: data.chapters.map((c) =>
      c.order <= chapterAt
        ? c
        : { ...c, slug: r(c.slug), title: `Chapter ${c.order}` },
    ),
    items: data.items
      .filter((i) => reached(i.visible_after_mission))
      .map((i) => ({
        ...i,
        before_gate: r(i.before_gate),
        lost_at_mission: rOpt(i.lost_at_mission),
      })),
    optionalMissions: data.optionalMissions
      .filter((o) => o.opensOrder <= at)
      .map((o) => ({
        ...o,
        chapter: r(o.chapter),
        opensAnchor: r(o.opensAnchor),
        closesAt: r(o.closesAt),
      })),
    areas: data.areas.filter((a) => reached(a.visible_after_mission)),
    gates: data.gates.map((g) =>
      g.order <= nextAt
        ? { ...g, mission: r(g.mission) }
        : {
            ...g,
            mission: r(g.mission),
            lost: g.lost.map((_, i) => `Lost ${g.order}.${i + 1}`),
            sources: g.sources.map((s, i) => ({
              ...s,
              url: `https://example.invalid/gate-${g.order}-${i + 1}`,
              title: `Source ${g.order}.${i + 1}`,
            })),
          },
    ),
    trophies: [],
    training: { rules: [], challenges: [] },
    pois: data.pois
      .filter(
        (p) =>
          reached(p.visible_after_mission) &&
          reached(areaGate.get(p.area) ?? ""),
      )
      .map((p) => ({ ...p, lost_at_mission: rOpt(p.lost_at_mission) })),
    collectibles: data.collectibles
      .filter((s) => reached(s.visible_after_mission) && reachedArea(s.area))
      .map((s) => ({
        ...s,
        spots: (s.spots ?? []).filter(
          (p) =>
            reached(p.visible_after_mission) &&
            reached(areaGate.get(p.area) ?? ""),
        ),
      }))
      .filter((s) => s.spots.length > 0),
    romance: {
      levels: [],
      raises: [],
      lowers: [],
      stakes: {
        id: "",
        before_gate: "",
        lines: [],
        visible_after_mission: "",
        sources: [],
      },
    },
    criminalProfile: { tiers: [] },
  };
}

/**
 * Every Romance and Criminal profile entry (ADR 0019) with the strings it can
 * render, one per field, its id, and the mission it shows after.
 */
function guidanceEntries(data: CuratedData): {
  id: string;
  visible_after_mission: string;
  lost_at_mission?: string;
  pieces: string[];
}[] {
  const { levels, raises, lowers, stakes } = data.romance;
  return [
    ...levels.map((l) => ({ ...l, pieces: [l.name ?? "", l.summary] })),
    ...[...raises, ...lowers].map((e) => ({ ...e, pieces: [e.text] })),
    { ...stakes, pieces: stakes.lines },
    ...data.criminalProfile.tiers.map((t) => ({
      ...t,
      pieces: [t.moves, t.effects],
    })),
  ];
}

/** A guidance entry past its lost_at_mission is hidden again, like a closed stakes block. */
function guidanceHiddenAt(
  data: CuratedData,
  e: { visible_after_mission: string; lost_at_mission?: string },
  at: number,
): boolean {
  const orderOf = (slug: string) =>
    data.missions.find((m) => m.slug === slug)!.order;
  return (
    orderOf(e.visible_after_mission) > at ||
    (e.lost_at_mission !== undefined && orderOf(e.lost_at_mission) <= at)
  );
}

/** Order of the next gate (the first at or after `at`), or Infinity after the last. */
function laterGateFrom(data: CuratedData, at: number): number {
  return data.gates.find((g) => g.order >= at)?.order ?? Infinity;
}

/** A slug as typed both ways: `moses-car-sales` and `moses car sales`. */
const forms = (slug: string) => [slug, slug.replace(/-/g, " ")];

/**
 * The section labels no visible spot carries at `mission`, from the gates
 * alone: a label shared with a visible spot is shown, so not a leak.
 */
function hiddenSections(data: CuratedData, mission: string): string[] {
  const hidden = new Set<string>();
  const shown = new Set<string>();
  for (const spot of data.collectibles.flatMap((s) => s.spots ?? [])) {
    if (spot.section === undefined) continue;
    (isSpotVisible(data, mission, spot.id) ? shown : hidden).add(spot.section);
  }
  return [...hidden].filter((label) => !shown.has(label));
}

const NONSENSE = ["qzxjv", "zzzz zzzz", "xyzzy plugh"];
const COMMON = ["the", "car", "a", "e", "to do", "o"];

/**
 * Every query ADR 0015 and ADR 0020 list for one current mission, plus the
 * hidden text's own words: the titles, names, aliases (of items, optional
 * missions, areas and POIs), descriptions and ids of everything hidden.
 */
export function leakQueries(data: CuratedData, current: string): string[] {
  const at = data.missions.find((m) => m.slug === current)!.order;
  const chapterSlug = data.missions.find((m) => m.slug === current)!.chapter;
  const chapterAt = data.chapters.find((c) => c.slug === chapterSlug)!.order;
  const hiddenItems = data.items.filter(
    (i) =>
      data.missions.find((m) => m.slug === i.visible_after_mission)!.order > at,
  );
  const hiddenOptionals = data.optionalMissions.filter(
    (o) => o.opensOrder > at,
  );
  const hiddenAreas = data.areas.filter(
    (a) =>
      data.missions.find((m) => m.slug === a.visible_after_mission)!.order > at,
  );
  const hiddenSets = data.collectibles.filter(
    (s) =>
      data.missions.find((m) => m.slug === s.visible_after_mission)!.order > at,
  );
  const orderOf = (slug: string) =>
    data.missions.find((m) => m.slug === slug)!.order;
  // Hidden by its own gate or its area's, as isPoiVisible reads both.
  const hiddenPois = data.pois.filter(
    (p) =>
      orderOf(p.visible_after_mission) > at ||
      orderOf(
        data.areas.find((a) => a.slug === p.area)!.visible_after_mission,
      ) > at,
  );
  // Hidden by its own gate, its area's or its set's, as isSpotVisible reads all three.
  const hiddenSpots = data.collectibles.flatMap((s) =>
    (s.spots ?? []).filter(
      (p) =>
        orderOf(s.visible_after_mission) > at ||
        orderOf(p.visible_after_mission) > at ||
        orderOf(
          data.areas.find((a) => a.slug === p.area)!.visible_after_mission,
        ) > at,
    ),
  );
  const later = data.missions.filter((m) => m.order > at);
  const isLater = (mission: string) =>
    data.missions.find((m) => m.slug === mission)!.order > at;
  const unreached = data.chapters.filter((c) => c.order > chapterAt);
  return [
    // Ids and slugs are kebab-case names that can differ from the titles, so
    // each is probed hyphenated and spaced.
    ...hiddenItems.flatMap((i) => [
      i.title,
      ...(i.aliases ?? []),
      i.how_to,
      i.location ?? "",
      ...forms(i.id),
      ...i.sources.map((src) => src.title),
    ]),
    ...hiddenOptionals.flatMap((o) => [
      o.title,
      ...(o.aliases ?? []),
      ...(o.titleWords ?? []),
      o.note ?? "",
      ...forms(o.slug),
      ...o.sources.map((src) => src.title),
    ]),
    ...hiddenAreas.flatMap((a) => [
      a.name,
      ...(a.aliases ?? []),
      ...forms(a.slug),
    ]),
    ...hiddenSets.flatMap((s) => [s.name, ...forms(s.id)]),
    ...hiddenSpots.flatMap((p) => [p.location, ...forms(p.id)]),
    ...hiddenSections(data, current),
    ...later.flatMap((m) => [
      m.title,
      ...(m.description === null ? [] : [m.description]),
      ...(m.aliases ?? []),
      ...(m.titleWords ?? []),
      ...forms(m.slug),
    ]),
    ...unreached.flatMap((c) => [c.title, ...forms(c.slug)]),
    ...data.gates
      .filter((g) => g.order > laterGateFrom(data, at))
      .flatMap((g) => [...g.lost, ...g.sources.map((s) => s.title)]),
    // Search reads no trophy or training entry, so a page that did would show
    // on a query for one: the reference holds none of them. It reads visible
    // POIs (ADR 0020), so the reference keeps those and holds no hidden one.
    ...data.trophies
      .filter((t) => isLater(t.visible_after_mission))
      .flatMap((t) => [t.name, ...forms(t.id)]),
    ...hiddenPois.flatMap((p) => [
      p.name,
      ...(p.aliases ?? []),
      ...(p.description ? [p.description] : []),
      ...forms(p.id),
    ]),
    ...data.training.challenges
      .filter((c) => isLater(c.visible_after_mission))
      .flatMap((c) => [c.title, ...forms(c.id)]),
    ...guidanceEntries(data)
      .filter((e) => guidanceHiddenAt(data, e, at))
      .flatMap((e) => [...e.pieces, ...forms(e.id)]),
    ...NONSENSE,
    ...COMMON,
  ].filter((q) => q.trim() !== "");
}

/** Ids from a mix of hidden and visible entries (spots included), as ticks left from an earlier position. */
export function mixedChecked(data: CuratedData): Set<string> {
  const ids = [
    ...data.items.map((i) => i.id),
    ...data.optionalMissions.map((o) => o.slug),
    ...data.collectibles.flatMap((s) => (s.spots ?? []).map((p) => p.id)),
  ];
  return new Set(ids.filter((_, index) => index % 3 !== 1));
}

/**
 * Stored found marks (poi_visits) from a mix of hidden and visible POIs, as
 * marks left from an earlier story position: every id, services included,
 * since the view must ignore the ones it can't use.
 */
export function mixedFound(data: CuratedData): Set<string> {
  return new Set(
    data.pois.filter((_, index) => index % 3 !== 1).map((p) => p.id),
  );
}

/**
 * The titles and names a page must not carry at `mission`, as [kind, text]
 * pairs: later missions (title, description, aliases and title words), hidden items and unopened optional missions (title,
 * aliases and title words), unreached areas (name and aliases), unreached chapters, hidden collectible sets (name
 * and id, hyphenated and spaced), hidden POIs (name, aliases, description, id
 * hyphenated and spaced), hidden collectible spots (location, id hyphenated and
 * spaced), the section labels no visible spot carries (kind "section") and hidden Romance and Criminal profile entries (level
 * names and summaries, raise and lower text, stakes lines, tier moves and
 * effects, and each id hyphenated and spaced); a stakes block past its
 * lost_at_mission is hidden again. Unlike `withoutHidden`, this
 * reads the app's own gates: a page that shows banned text the gates hide is a
 * leak, whatever the reference says.
 */
export function bannedAt(
  data: CuratedData,
  mission: string,
): [kind: string, text: string][] {
  const current = data.missions.find((m) => m.slug === mission)!;
  const chapterAt = data.chapters.find(
    (c) => c.slug === current.chapter,
  )!.order;
  return [
    ...data.missions
      .filter((m) => m.order > current.order)
      .flatMap((m) =>
        [
          m.title,
          m.description ?? "",
          ...(m.aliases ?? []),
          ...(m.titleWords ?? []),
        ]
          .filter((t) => t !== "")
          .map((t): [string, string] => ["mission", t]),
      ),
    ...data.items
      .filter((i) => !isVisible(data, i, mission))
      .flatMap((i) =>
        [i.title, ...(i.aliases ?? [])].map((t): [string, string] => [
          "item",
          t,
        ]),
      ),
    ...data.optionalMissions
      .filter((o) => !isTickable(data, o.slug, mission))
      .flatMap((o) =>
        [o.title, ...(o.aliases ?? []), ...(o.titleWords ?? [])].map(
          (t): [string, string] => ["optional", t],
        ),
      ),
    ...data.areas
      .filter((a) => !isAreaVisible(data, a, mission))
      .flatMap((a) =>
        [a.name, ...(a.aliases ?? [])].map((n): [string, string] => [
          "area",
          n,
        ]),
      ),
    ...data.chapters
      .filter((c) => c.order > chapterAt)
      .map((c): [string, string] => ["chapter", c.title]),
    ...data.collectibles
      .filter((s) => !isTrainingVisible(data, s, mission))
      .flatMap((s) =>
        [s.name, ...forms(s.id)].map((t): [string, string] => ["set", t]),
      ),
    ...data.collectibles
      .flatMap((s) => s.spots ?? [])
      .filter((p) => !isSpotVisible(data, mission, p.id))
      .flatMap((p) =>
        [p.location, ...forms(p.id)].map((t): [string, string] => ["spot", t]),
      ),
    ...hiddenSections(data, mission).map((t): [string, string] => [
      "section",
      t,
    ]),
    ...data.pois
      .filter((p) => !isPoiVisible(data, p, mission))
      .flatMap((p) =>
        [p.name, ...(p.aliases ?? []), p.description ?? "", ...forms(p.id)]
          .filter((t) => t !== "")
          .map((t): [string, string] => ["poi", t]),
      ),
    ...guidanceEntries(data)
      .filter(
        (e) =>
          !isTrainingVisible(data, e, mission) ||
          (e.lost_at_mission !== undefined &&
            closesIn(data, mission, e.lost_at_mission).state === "closed"),
      )
      .flatMap((e) =>
        [...e.pieces, ...forms(e.id)]
          .filter((t) => t !== "")
          .map((t): [string, string] => [
            e.id.startsWith("profile-") ? "profile" : "romance",
            t,
          ]),
      ),
  ];
}

/**
 * The text a page may carry at `mission`, from the gates alone and not from
 * `searchView`: reached main missions' title and description, visible items' title, how-to and location, opened optional
 * missions, reached areas and their aliases, visible POIs' name and description,
 * visible spots' location, section and their set's name, and the fixed headings. A
 * banned string inside one of these is visible, not a leak. Item, optional mission, main mission and POI aliases are not listed: the results
 * page never shows one (ADR 0020).
 */
export function visibleTextAt(data: CuratedData, mission: string): string[] {
  return [
    ...data.missions
      .filter((m) => isMissionReached(data, m, mission))
      .flatMap((m) => [m.title, m.description ?? ""]),
    ...data.items
      .filter((i) => isVisible(data, i, mission))
      .flatMap((i) => [i.title, i.how_to, i.location ?? ""]),
    ...data.optionalMissions
      .filter((o) => isTickable(data, o.slug, mission))
      .map((o) => o.title),
    ...data.areas
      .filter((a) => isAreaVisible(data, a, mission))
      .flatMap((a) => [a.name, ...(a.aliases ?? [])]),
    ...data.pois
      .filter((p) => isPoiVisible(data, p, mission))
      .flatMap((p) => [p.name, p.description ?? ""]),
    ...data.collectibles.flatMap((s) =>
      (s.spots ?? [])
        .filter((p) => isSpotVisible(data, mission, p.id))
        .flatMap((p) => [p.location, s.name, p.section ?? ""]),
    ),
    ...CATEGORIES,
    "Optional missions",
  ].filter((s) => s !== "");
}

/**
 * The Romance and Criminal profile text a page may carry at `mission`, from
 * the raw entries and their orders alone, never from `romanceView` or
 * `profileView`: each visible level (a nameless one as "Level N"), raise,
 * lower and tier, and the stakes lines while the block shows (visible and not
 * past its lost_at_mission). Fixed page strings are the caller's.
 */
export function guidanceVisibleTextAt(
  data: CuratedData,
  mission: string,
): string[] {
  const at = data.missions.find((m) => m.slug === mission)!.order;
  const shown = (e: {
    visible_after_mission: string;
    lost_at_mission?: string;
  }) => !guidanceHiddenAt(data, e, at);
  return [
    ...data.romance.levels.filter(shown).flatMap((l) => [l.name, l.summary]),
    ...[...data.romance.raises, ...data.romance.lowers]
      .filter(shown)
      .map((e) => e.text),
    ...(shown(data.romance.stakes) ? data.romance.stakes.lines : []),
    ...data.criminalProfile.tiers
      .filter(shown)
      .flatMap((t) => [t.tier, t.moves, t.effects]),
  ];
}

/** Whether the stakes block shows at `mission`: reached and not yet lost, from the orders alone. */
export function stakesShownAt(data: CuratedData, mission: string): boolean {
  const at = data.missions.find((m) => m.slug === mission)!.order;
  return !guidanceHiddenAt(data, data.romance.stakes, at);
}
