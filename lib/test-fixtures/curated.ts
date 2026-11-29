import { parseCurated, type CuratedData } from "../curated";

type Obj = Record<string, unknown>;

/** Loosely typed so tests can delete or corrupt fields. */
export interface FixtureRaw {
  missions: { chapters: Obj[]; missions: Obj[] };
  gates: { gates: Obj[] };
  areas: { areas: Obj[] };
  itemFiles: Record<string, { items: Obj[] }>;
  training: { rules: Obj[]; places: Obj[]; challenges: Obj[] };
  trophies: { trophies: Obj[] };
  collectibles: { sets: Obj[] };
}

const source = {
  url: "https://example.com/guide",
  title: "Example guide",
  accessed: "2026-11-25",
};

function item(
  id: string,
  gate: string,
  visibleAfter: string,
  extra: Obj = {},
): Obj {
  return {
    id,
    title: `Item ${id}`,
    category: "General",
    before_gate: gate,
    visible_after_mission: visibleAfter,
    verified: true,
    how_to: "Do the thing.",
    location: "Somewhere.",
    sources: [source],
    ...extra,
  };
}

function optional(
  slug: string,
  chapter: string,
  opensAfter: string,
  closesAt: string,
  extra: Obj = {},
): Obj {
  return {
    slug,
    title: `Optional ${slug}`,
    chapter,
    kind: "optional",
    character: "jason",
    opens_after: opensAfter,
    closes_at: closesAt,
    sources: [source],
    ...extra,
  };
}

function area(
  slug: string,
  name: string,
  visibleAfter: string,
  extra: Obj = {},
): Obj {
  return {
    slug,
    name,
    visible_after_mission: visibleAfter,
    sources: [source],
    ...extra,
  };
}

function rule(stat: string, visibleAfter: string, extra: Obj = {}): Obj {
  return {
    stat,
    line: `How ${stat} rises.`,
    visible_after_mission: visibleAfter,
    ...extra,
  };
}

function place(
  id: string,
  visibleAfter: string,
  stats: string[],
  extra: Obj = {},
): Obj {
  return {
    id,
    name: `Place ${id}`,
    stats,
    visible_after_mission: visibleAfter,
    sources: [source],
    ...extra,
  };
}

function challenge(id: string, visibleAfter: string, extra: Obj = {}): Obj {
  return {
    id,
    title: `Challenge ${id}`,
    requirement: "Do it once.",
    visible_after_mission: visibleAfter,
    sources: [source],
    ...extra,
  };
}

function trophy(
  id: string,
  visibleAfter: string,
  kind: string,
  extra: Obj = {},
): Obj {
  return {
    id,
    name: `Trophy ${id}`,
    grade: "Bronze",
    kind,
    requirement: "Do the thing once.",
    visible_after_mission: visibleAfter,
    links: [],
    sources: [source],
    ...extra,
  };
}

function set(
  id: string,
  group: string,
  total: number,
  visibleAfter: string,
  extra: Obj = {},
): Obj {
  return {
    id,
    name: `Set ${id}`,
    group,
    total,
    visible_after_mission: visibleAfter,
    sources: [source],
    evidence: { basis: "best-guess", note: "Latest plausible mission." },
    ...extra,
  };
}

/**
 * Valid raw curated input: 2 chapters, 8 main missions (m1-m4, m5-m8), gates
 * at m3 and m7, and 4 optionals listed after the mains: o1 (opens m1, closes
 * m3), o2 (opens o1, closes m3), o3 (opens m2, closes m7), o4 (opens m5,
 * never closes). Areas: r1 "Region One" (region, visible m1, alias "the
 * Region"), r2 "Region Two" (region, m5), district d1 "District One" under r2
 * (m6), and county c1 "County One" (m1) last, parent of both regions; none is
 * placed on an item or optional. Training: one rule per stat (all m1), places
 * p1 "Place p1" (Strength, m1, r1, fee "$100") and p2 (Strength and Cardio, m5,
 * r2, lost at m7), challenges ch1 "Challenge ch1" (m1) and ch2 (m6, d1).
 * Trophies: tr1 "Trophy tr1" (collect, m1), tr2 (side, m3, links item a and
 * optional o3), tr3 "Second Chapter" (story, m5: a chapter trophy, named after
 * the chapter that starts at m5) and tr4 (activity, m7, links item d and
 * optional o4). Collectible sets (all "Set sN"): s1 (collections, 20, target
 * 15, trophy tr1 at 5; m1), s2 (exploration, 10; m1), s3 (activities, 50,
 * target 40, trophy tr2 at 25, so its trophy is hidden when the set shows; m2),
 * s4 (discovery, 30; m5, area r2), s5 (collections, 8, target 6, trophy tr4 at
 * 8; m7) and s6 (exploration, 12; m6, area d1). A fresh copy per call so
 * tests can mutate it freely.
 */
export function fixtureRaw(): FixtureRaw {
  return {
    missions: {
      chapters: [
        { slug: "first-chapter", title: "First Chapter" },
        { slug: "second-chapter", title: "Second Chapter" },
      ],
      missions: [
        ...["m1", "m2", "m3", "m4"].map((slug) => ({
          slug,
          title: `Mission ${slug}`,
          chapter: "first-chapter",
        })),
        ...["m5", "m6", "m7", "m8"].map((slug) => ({
          slug,
          title: `Mission ${slug}`,
          chapter: "second-chapter",
        })),
        optional("o1", "first-chapter", "m1", "m3"),
        optional("o2", "first-chapter", "o1", "m3"),
        optional("o3", "first-chapter", "m2", "m7"),
        optional("o4", "second-chapter", "m5", "never"),
      ],
    },
    gates: {
      gates: [
        { mission: "m3", lost: ["Thing one"], sources: [source] },
        { mission: "m7", lost: ["Thing two"], sources: [source] },
      ],
    },
    areas: {
      areas: [
        area("r1", "Region One", "m1", {
          kind: "region",
          parent: "c1",
          aliases: ["the Region"],
        }),
        area("r2", "Region Two", "m5", { kind: "region", parent: "c1" }),
        area("d1", "District One", "m6", { kind: "district", parent: "r2" }),
        area("c1", "County One", "m1", { kind: "county" }),
      ],
    },
    itemFiles: {
      m3: {
        items: [
          item("a", "m3", "m1"),
          item("b", "m3", "m2", { lost_at_mission: "m3" }),
          item("c", "m3", "m3"),
        ],
      },
      m7: {
        items: [item("d", "m7", "m5"), item("e", "m7", "m7")],
      },
    },
    training: {
      rules: [
        rule("Strength", "m1"),
        rule("Cardio", "m1"),
        rule("Focus", "m1"),
      ],
      places: [
        place("p1", "m1", ["Strength"], { fee: "$100", area: "r1" }),
        place("p2", "m5", ["Strength", "Cardio"], {
          area: "r2",
          lost_at_mission: "m7",
        }),
      ],
      challenges: [
        challenge("ch1", "m1"),
        challenge("ch2", "m6", { area: "d1" }),
      ],
    },
    trophies: {
      trophies: [
        trophy("tr1", "m1", "collect"),
        trophy("tr2", "m3", "side", { links: ["a", "o3"] }),
        trophy("tr3", "m5", "story", { name: "Second Chapter" }),
        trophy("tr4", "m7", "activity", { links: ["d", "o4"] }),
      ],
    },
    collectibles: {
      sets: [
        set("s1", "collections", 20, "m1", {
          completion_target: 15,
          trophy: "tr1",
          trophy_target: 5,
        }),
        set("s2", "exploration", 10, "m1"),
        set("s3", "activities", 50, "m2", {
          completion_target: 40,
          trophy: "tr2",
          trophy_target: 25,
        }),
        set("s4", "discovery", 30, "m5", { area: "r2" }),
        set("s5", "collections", 8, "m7", {
          completion_target: 6,
          trophy: "tr4",
          trophy_target: 8,
        }),
        set("s6", "exploration", 12, "m6", { area: "d1" }),
      ],
    },
  };
}

export function fixtureData(): CuratedData {
  return parseCurated(fixtureRaw());
}
