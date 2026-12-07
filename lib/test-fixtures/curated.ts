import { parseCurated, type CuratedData } from "../curated";

type Obj = Record<string, unknown>;

/** Loosely typed so tests can delete or corrupt fields. */
export interface FixtureRaw {
  missions: { chapters: Obj[]; missions: Obj[] };
  gates: { gates: Obj[] };
  areas: { areas: Obj[] };
  itemFiles: Record<string, { items: Obj[] }>;
  training: { rules: Obj[]; challenges: Obj[] };
  pois: { pois: Obj[] };
  trophies: { trophies: Obj[] };
  collectibles: { sets: Obj[] };
  romance: {
    levels: Obj[];
    raises: Obj[];
    lowers: Obj[];
    stakes: Obj;
  };
  criminalProfile: { tiers: Obj[] };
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

function poi(
  id: string,
  kind: string,
  visibleAfter: string,
  area: string,
  extra: Obj = {},
): Obj {
  return {
    id,
    name: `Place ${id}`,
    kind,
    area,
    visible_after_mission: visibleAfter,
    sources: [source],
    evidence: { basis: "best-guess", note: "Latest plausible mission." },
    ...extra,
  };
}

const romanceEvidence = {
  basis: "best-guess",
  note: "Latest plausible mission.",
};

function romanceLevel(
  level: number,
  visibleAfter: string,
  extra: Obj = {},
): Obj {
  return {
    id: `romance-level-${level}`,
    level,
    summary: `Summary of level ${level}.`,
    visible_after_mission: visibleAfter,
    sources: [source],
    evidence: romanceEvidence,
    ...extra,
  };
}

function romanceEntry(
  id: string,
  text: string,
  visibleAfter: string,
  extra: Obj = {},
): Obj {
  return {
    id,
    text,
    visible_after_mission: visibleAfter,
    sources: [source],
    evidence: romanceEvidence,
    ...extra,
  };
}

function profileTier(tier: string, visibleAfter: string, extra: Obj = {}): Obj {
  return {
    id: `profile-${tier.toLowerCase()}`,
    tier,
    moves: `What moves you to ${tier}.`,
    effects: `What ${tier} does in play.`,
    visible_after_mission: visibleAfter,
    sources: [source],
    evidence: romanceEvidence,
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

/** Fields of the main missions that carry a description. */
const mainExtra: Record<string, Obj> = {
  m2: { description: "An opening job." },
  m6: { description: "A job in Region One." },
};

/**
 * Puts the main missions `slugs` (consecutive, in one chapter, no gate) in
 * parallel group `group` (ADR 0022). The fixture has none by default, so a
 * test that needs one asks for it.
 */
export function groupMissions(
  raw: FixtureRaw,
  group: string,
  slugs: string[],
): void {
  for (const m of raw.missions.missions) {
    if (slugs.includes(m.slug as string)) m.parallel_group = group;
  }
}

function spot(
  id: string,
  area: string,
  visibleAfter: string,
  location: string,
  extra: Obj = {},
): Obj {
  return {
    id,
    area,
    location,
    visible_after_mission: visibleAfter,
    sources: [source],
    evidence: { basis: "best-guess", note: "Latest plausible mission." },
    ...extra,
  };
}

/**
 * Gives the fixture collectible spots (ADR 0023) by adding three sets; the
 * default fixture has none, so a test that needs spots asks for them.
 *  - sp1 "Set sp1" (exploration, total 4, m1): a complete set. sp1-01 (m1, r1)
 *    shows early, sp1-02 (m3, r1) is gated to a later mission, sp1-03 (m5, r2)
 *    and sp1-04 (m6, district d1) sit in areas that open later.
 *  - sp2 "Set sp2" (collections, total 6, m2): a partial set with two spots,
 *    sp2-01 (m2, r1) and sp2-02 (m4, r1).
 *  - sp3 "Set sp3" (activities, total 2, m5): complete and itself hidden until
 *    m5; sp3-01 (m5, r2) and sp3-02 (m6, r2).
 * Each location is distinct text no other fixture field repeats, so a page
 * that carries a hidden one is found by it.
 */
export function addSpots(raw: FixtureRaw): FixtureRaw {
  raw.collectibles.sets.push(
    set("sp1", "exploration", 4, "m1", {
      spots: [
        spot(
          "sp1-01",
          "r1",
          "m1",
          "Behind the old cannery, beneath a pier crane.",
        ),
        spot(
          "sp1-02",
          "r1",
          "m3",
          "Inside the flooded storm drain below the overpass.",
        ),
        spot("sp1-03", "r2", "m5", "Along the reef shelf past the red buoy."),
        spot("sp1-04", "d1", "m6", "Under the jetty, facing the open water."),
      ],
    }),
    set("sp2", "collections", 6, "m2", {
      spots: [
        spot("sp2-01", "r1", "m2", "On the roof of the closed bowling alley."),
        spot("sp2-02", "r1", "m4", "Hanging above the marina fuel dock."),
      ],
    }),
    set("sp3", "activities", 2, "m5", {
      spots: [
        spot("sp3-01", "r2", "m5", "Carved into the west quarry gate."),
        spot("sp3-02", "r2", "m6", "Sprayed on the stadium ticket office."),
      ],
    }),
  );
  return raw;
}

/** The fixture with spots (see `addSpots`), parsed. */
export function spotData(): CuratedData {
  return parseCurated(addSpots(fixtureRaw()));
}

/**
 * `addSpots` plus a sectioned set counted in sections, and related
 * collections (ADR 0023, amendment 2026-12-03):
 *  - sec1 "Set sec1" (exploration, total 3, counts sections, m2): sec1-01 (m2,
 *    r1) and sec1-03 (m2, r1) in "Harbour Quay Zone"; sec1-02 (m3, r1) and
 *    sec1-04 (m4, r1) in "Foghorn Reach", so that section is partly hidden
 *    until m4; sec1-05 (m5, r2) alone in "Zephyr Hollow Annex", wholly hidden
 *    until m5. Three sections, so the set is complete. Listed in an order that
 *    interleaves the first two sections.
 *  - item a (visible m1) relates to sec1 (m2) and sp3 (m5): both open after
 *    it. Optional o1 (opens m1) relates to sp1 (a page), s2 (visible, lists no
 *    spots, so no page) and sp3 (m5).
 */
export function addSections(raw: FixtureRaw): FixtureRaw {
  addSpots(raw);
  raw.collectibles.sets.push(
    set("sec1", "exploration", 3, "m2", {
      counts: "sections",
      spots: [
        spot("sec1-01", "r1", "m2", "Beside the quay bollards at low tide.", {
          section: "Harbour Quay Zone",
        }),
        spot("sec1-02", "r1", "m3", "Under the foghorn platform stairs.", {
          section: "Foghorn Reach",
        }),
        spot("sec1-03", "r1", "m2", "Atop the ferry ticket hut roof.", {
          section: "Harbour Quay Zone",
        }),
        spot("sec1-04", "r1", "m4", "Behind the foghorn generator shed.", {
          section: "Foghorn Reach",
        }),
        spot("sec1-05", "r2", "m5", "Inside the hollow past the viaduct.", {
          section: "Zephyr Hollow Annex",
        }),
      ],
    }),
  );
  const itemA = raw.itemFiles.m3.items.find((i) => i.id === "a");
  if (!itemA) throw new Error("no fixture item a");
  itemA.collections = ["sec1", "sp3"];
  const o1 = raw.missions.missions.find((m) => m.slug === "o1");
  if (!o1) throw new Error("no fixture optional o1");
  o1.collections = ["sp1", "s2", "sp3"];
  return raw;
}

/** The fixture with sections and related collections (see `addSections`), parsed. */
export function sectionData(): CuratedData {
  return parseCurated(addSections(fixtureRaw()));
}

/**
 * Valid raw curated input: 2 chapters, 8 main missions (m1-m4, m5-m8), gates
 * at m3 and m7, a description on m2 ("An opening job.") and m6 ("A job in
 * Region One."), no parallel group (see `groupMissions`), and 4 optionals listed after the mains: o1 (opens m1, closes
 * m3), o2 (opens o1, closes m3), o3 (opens m2, closes m7), o4 (opens m5,
 * never closes). Areas: r1 "Region One" (region, visible m1, alias "the
 * Region"), r2 "Region Two" (region, m5), district d1 "District One" under r2
 * (m6), and county c1 "County One" (m1) last, parent of both regions; none is
 * placed on an item or optional. Training: one rule per stat (all m1), challenges
 * ch1 "Challenge ch1" (m1) and ch2 (m6, d1). Points of interest (all "Place
 * id", each with an evidence note): training p1 (Strength, m1, r1, fee "$100")
 * and p2 (Strength and Cardio, m5, r2, fee "$200", lost at m7); shops sh1
 * (clothing, m1, r1) and sh2 (weapons, m5, r2, fee "$50"); safehouse sf1 (m3,
 * r1); service sv1 (m5, r2); activity ac1 (m2, r1, lost at m4); landmark lm1 (m1,
 * r1, with a description); viewpoint vp1 (m6, d1); easter egg ee1 (m7, r2, with
 * a description). No item points at one: tests set `poi` on an item themselves.
 * Trophies: tr1 "Trophy tr1" (collect, m1), tr2 (side, m3, links item a and
 * optional o3), tr3 "Second Chapter" (story, m5: a chapter trophy, named after
 * the chapter that starts at m5) and tr4 (activity, m7, links item d and
 * optional o4). Collectible sets (all "Set sN"): s1 (collections, 20, target
 * 15, trophy tr1 at 5; m1), s2 (exploration, 10; m1), s3 (activities, 50,
 * target 40, trophy tr2 at 25, so its trophy is hidden when the set shows; m2),
 * s4 (discovery, 30; m5, area r2), s5 (collections, 8, target 6, trophy tr4 at
 * 8; m7) and s6 (exploration, 12; m6, area d1). Romance (every entry has an
 * evidence note): levels 1 "Meter one", 2 "Meter two", 3 "Meter three" and 4
 * "Meter four", all m1, ids `romance-level-N`; raises romance-raise-1 (m1) and
 * romance-raise-2 (m5); lower romance-lower-1 (m1); the stakes block at m5
 * before the m7 gate, lost at m7, two lines. Item a and optional o3 carry
 * `romance: true`. Criminal profile tiers `profile-<tier>`: Professional and Hardened (m1), Violent and Psycho (m3),
 * Irredeemable (m7). A fresh copy per call so tests can mutate it freely.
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
          ...mainExtra[slug],
        })),
        ...["m5", "m6", "m7", "m8"].map((slug) => ({
          slug,
          title: `Mission ${slug}`,
          chapter: "second-chapter",
          ...mainExtra[slug],
        })),
        optional("o1", "first-chapter", "m1", "m3"),
        optional("o2", "first-chapter", "o1", "m3"),
        optional("o3", "first-chapter", "m2", "m7", { romance: true }),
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
          item("a", "m3", "m1", { romance: true }),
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
      challenges: [
        challenge("ch1", "m1"),
        challenge("ch2", "m6", { area: "d1" }),
      ],
    },
    pois: {
      pois: [
        poi("p1", "training", "m1", "r1", { stats: ["Strength"], fee: "$100" }),
        poi("p2", "training", "m5", "r2", {
          stats: ["Strength", "Cardio"],
          fee: "$200",
          lost_at_mission: "m7",
        }),
        poi("sh1", "shop", "m1", "r1", { subtype: "clothing" }),
        poi("sh2", "shop", "m5", "r2", { subtype: "weapons", fee: "$50" }),
        poi("sf1", "safehouse", "m3", "r1"),
        poi("sv1", "service", "m5", "r2"),
        poi("ac1", "activity", "m2", "r1", { lost_at_mission: "m4" }),
        poi("lm1", "landmark", "m1", "r1", {
          description: "A quiet corner worth a look.",
        }),
        poi("vp1", "viewpoint", "m6", "d1"),
        poi("ee1", "easter-egg", "m7", "r2", {
          description: "A hidden tune plays here.",
        }),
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
    romance: {
      levels: [
        romanceLevel(1, "m1", { name: "Meter one" }),
        romanceLevel(2, "m1", { name: "Meter two" }),
        romanceLevel(3, "m1", { name: "Meter three" }),
        romanceLevel(4, "m1", { name: "Meter four" }),
      ],
      raises: [
        romanceEntry("romance-raise-1", "Hold hands often.", "m1"),
        romanceEntry("romance-raise-2", "Rob a bank together.", "m5"),
      ],
      lowers: [romanceEntry("romance-lower-1", "Ignore her texts.", "m1")],
      stakes: {
        id: "romance-stakes",
        lines: [
          "Reach level three before the talk.",
          "Neglect costs one ending.",
        ],
        before_gate: "m7",
        visible_after_mission: "m5",
        lost_at_mission: "m7",
        sources: [source],
        evidence: romanceEvidence,
      },
    },
    criminalProfile: {
      tiers: [
        profileTier("Professional", "m1"),
        profileTier("Hardened", "m1"),
        profileTier("Violent", "m3"),
        profileTier("Psycho", "m3"),
        profileTier("Irredeemable", "m7"),
      ],
    },
  };
}

export function fixtureData(): CuratedData {
  return parseCurated(fixtureRaw());
}
