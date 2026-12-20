import { describe, expect, it } from "vitest";
import {
  COLLECTIBLE_GROUPS,
  CuratedValidationError,
  isSetComplete,
  parseCurated,
  trophyCountIssues,
  type Trophy,
} from "./curated";
import {
  addSections,
  addSpots,
  fixtureRaw,
  groupMissions,
  type FixtureRaw,
} from "./test-fixtures/curated";

type Obj = Record<string, unknown>;

describe("parseCurated", () => {
  it("derives order, chapter order and counts", () => {
    const data = parseCurated(fixtureRaw());
    expect(data.missions.map((m) => [m.slug, m.order, m.chapterOrder])).toEqual(
      [
        ["m1", 1, 1],
        ["m2", 2, 2],
        ["m3", 3, 3],
        ["m4", 4, 4],
        ["m5", 5, 1],
        ["m6", 6, 2],
        ["m7", 7, 3],
        ["m8", 8, 4],
      ],
    );
    expect(data.chapters.map((c) => [c.order, c.missionCount])).toEqual([
      [1, 4],
      [2, 4],
    ]);
    expect(data.gates.map((g) => [g.mission, g.order])).toEqual([
      ["m3", 3],
      ["m7", 7],
    ]);
    expect(data.items).toHaveLength(5);
  });

  it("derives optional missions: anchor via the chain, order, and no closing order for never", () => {
    const { optionalMissions } = parseCurated(fixtureRaw());
    expect(
      optionalMissions.map((o) => [
        o.slug,
        o.opensAnchor,
        o.opensOrder,
        o.closesAt,
        o.closesOrder,
      ]),
    ).toEqual([
      ["o1", "m1", 1, "m3", 3],
      ["o2", "m1", 1, "m3", 3],
      ["o3", "m2", 2, "m7", 7],
      ["o4", "m5", 5, "never", null],
    ]);
    expect(optionalMissions[0]).toMatchObject({
      title: "Optional o1",
      kind: "optional",
      chapter: "first-chapter",
      character: "jason",
    });
  });

  it("sorts optional missions by opens order, then file order", () => {
    const raw = fixtureRaw();
    raw.missions.missions = [
      ...raw.missions.missions.slice(0, 8),
      ...raw.missions.missions.slice(8).reverse(),
    ];
    expect(parseCurated(raw).optionalMissions.map((o) => o.slug)).toEqual([
      "o2",
      "o1",
      "o3",
      "o4",
    ]);
  });

  it("leaves main order, chapter order, counts and gate order unchanged by optionals, wherever they are listed", () => {
    const withoutOptionals = fixtureRaw();
    withoutOptionals.missions.missions =
      withoutOptionals.missions.missions.slice(0, 8);
    for (const t of withoutOptionals.trophies.trophies) t.links = [];
    // Optionals that open at mains only, so they stay valid with no chain.
    const interleaved = withoutOptionals.missions.missions.slice();
    const base = fixtureRaw().missions.missions;
    interleaved.splice(0, 0, base[11]);
    interleaved.splice(3, 0, base[8]);
    interleaved.splice(7, 0, base[10]);

    const plain = parseCurated(withoutOptionals);
    const raw = fixtureRaw();
    raw.missions.missions = interleaved;
    const mixed = parseCurated(raw);

    expect(mixed.missions).toEqual(plain.missions);
    expect(mixed.chapters).toEqual(plain.chapters);
    expect(mixed.gates).toEqual(plain.gates);
  });

  it("sorts gates by mission order regardless of file order", () => {
    const raw = fixtureRaw();
    raw.gates.gates.reverse();
    expect(parseCurated(raw).gates.map((g) => g.mission)).toEqual(["m3", "m7"]);
  });

  const invalid: {
    name: string;
    edit: (raw: FixtureRaw) => void;
    error: string;
  }[] = [
    {
      name: "item without visible_after_mission",
      edit: (r) => delete r.itemFiles.m3.items[0].visible_after_mission,
      error: "items/m3.yaml: items.0.visible_after_mission",
    },
    {
      name: "unknown field (strict)",
      edit: (r) => (r.itemFiles.m3.items[0].order = 1),
      error: "items/m3.yaml",
    },
    {
      name: "non-https source",
      edit: (r) => {
        r.gates.gates[0].sources = [
          { url: "http://example.com", title: "t", accessed: "2026-11-25" },
        ];
      },
      error: "gates.yaml: gates.0.sources.0.url",
    },
    {
      name: "unknown evidence basis",
      edit: (r) => (r.itemFiles.m3.items[0].evidence = { basis: "unknown" }),
      error: "items/m3.yaml: items.0.evidence.basis",
    },
    {
      name: "evidence without a basis",
      edit: (r) => (r.missions.missions[8].evidence = { note: "Why." }),
      error: "missions.yaml: missions.8.evidence.basis",
    },
    {
      name: "unknown evidence field (strict)",
      edit: (r) =>
        (r.missions.missions[0].evidence = {
          basis: "best-guess",
          confidence: "low",
        }),
      error: "missions.yaml: missions.0.evidence",
    },
    {
      name: "empty evidence note",
      edit: (r) =>
        (r.itemFiles.m3.items[0].evidence = { basis: "best-guess", note: " " }),
      error: "items/m3.yaml: items.0.evidence.note",
    },
    {
      name: "item without a source",
      edit: (r) => (r.itemFiles.m3.items[0].sources = []),
      error: "items/m3.yaml: items.0.sources",
    },
    {
      name: "malformed accessed date",
      edit: (r) => {
        r.gates.gates[0].sources = [
          { url: "https://example.com", title: "t", accessed: "yesterday" },
        ];
      },
      error: "gates.yaml: gates.0.sources.0.accessed",
    },
    {
      name: "duplicate mission slug",
      edit: (r) => (r.missions.missions[1].slug = "m1"),
      error: 'duplicate mission slug "m1"',
    },
    {
      name: "duplicate chapter slug",
      edit: (r) => (r.missions.chapters[1].slug = "first-chapter"),
      error: 'duplicate chapter slug "first-chapter"',
    },
    {
      name: "duplicate item id across files",
      edit: (r) => (r.itemFiles.m7.items[0].id = "a"),
      error: 'duplicate item id "a"',
    },
    {
      name: "duplicate gate",
      edit: (r) => (r.gates.gates[1].mission = "m3"),
      error: 'duplicate gate "m3"',
    },
    {
      name: "mission with unknown chapter",
      edit: (r) => (r.missions.missions[0].chapter = "nope"),
      error: 'mission "m1" has unknown chapter "nope"',
    },
    {
      name: "missions out of chapter order",
      edit: (r) => (r.missions.missions[0].chapter = "second-chapter"),
      error: 'mission "m2" is out of chapter order',
    },
    {
      name: "chapter without missions",
      edit: (r) => r.missions.chapters.push({ slug: "empty", title: "Empty" }),
      error: 'chapter "empty" has no missions',
    },
    {
      name: "gate on a non-mission",
      edit: (r) => (r.gates.gates[0].mission = "nope"),
      error: 'gate mission "nope" is not a mission',
    },
    {
      name: "item for a non-gate",
      edit: (r) => (r.itemFiles.m3.items[0].before_gate = "m4"),
      error: 'item "a" has before_gate "m4" which is not a gate',
    },
    {
      name: "item in the wrong gate file",
      edit: (r) => (r.itemFiles.m3.items[0].before_gate = "m7"),
      error: 'items in this file must use "m3"',
    },
    {
      name: "unknown visible_after_mission",
      edit: (r) => (r.itemFiles.m3.items[0].visible_after_mission = "nope"),
      error: 'unknown visible_after_mission "nope"',
    },
    {
      name: "unknown lost_at_mission",
      edit: (r) => (r.itemFiles.m3.items[1].lost_at_mission = "nope"),
      error: 'unknown lost_at_mission "nope"',
    },
    {
      name: "lost before visible",
      edit: (r) => (r.itemFiles.m3.items[1].lost_at_mission = "m1"),
      error: "lost before it becomes visible",
    },
    {
      name: "visible after its gate",
      edit: (r) => (r.itemFiles.m3.items[0].visible_after_mission = "m4"),
      error: "becomes visible after its gate",
    },
    {
      name: "lost after its gate",
      edit: (r) => (r.itemFiles.m3.items[1].lost_at_mission = "m4"),
      error: "is lost after its gate",
    },
    {
      name: "optional without opens_after",
      edit: (r) => delete r.missions.missions[8].opens_after,
      error: "missions.yaml: missions.8.opens_after",
    },
    {
      name: "optional without closes_at",
      edit: (r) => delete r.missions.missions[8].closes_at,
      error: "missions.yaml: missions.8.closes_at",
    },
    {
      name: "optional without character",
      edit: (r) => delete r.missions.missions[8].character,
      error: "missions.yaml: missions.8.character",
    },
    {
      name: "optional without sources",
      edit: (r) => delete r.missions.missions[8].sources,
      error: "missions.yaml: missions.8.sources",
    },
    {
      name: "optional with empty sources",
      edit: (r) => (r.missions.missions[8].sources = []),
      error: "missions.yaml: missions.8.sources",
    },
    {
      name: "main mission with closes_at",
      edit: (r) => (r.missions.missions[0].closes_at = "m3"),
      error: "missions.yaml: missions.0.closes_at",
    },
    {
      name: "main mission with a note",
      edit: (r) => (r.missions.missions[0].note = "Hello."),
      error: "missions.yaml: missions.0.note",
    },
    {
      name: "unknown kind",
      edit: (r) => (r.missions.missions[8].kind = "side-quest"),
      error: "missions.yaml: missions.8.kind",
    },
    {
      name: "mission slug never (reserved)",
      edit: (r) => (r.missions.missions[11].slug = "never"),
      error: "missions.yaml: missions.11.slug",
    },
    {
      name: "unknown opens_after",
      edit: (r) => (r.missions.missions[8].opens_after = "nope"),
      error: 'unknown opens_after "nope"',
    },
    {
      name: "unknown closes_at",
      edit: (r) => (r.missions.missions[8].closes_at = "nope"),
      error: 'unknown closes_at "nope"',
    },
    {
      name: "closes_at naming an optional",
      edit: (r) => (r.missions.missions[8].closes_at = "o2"),
      error: 'closes_at "o2" which is an optional mission',
    },
    {
      name: "opens_after later than closes_at",
      edit: (r) => (r.missions.missions[8].opens_after = "m4"),
      error: 'opens_after "m4" which is later than closes_at "m3"',
    },
    {
      name: "opens_after cycle",
      edit: (r) => (r.missions.missions[8].opens_after = "o2"),
      error: "opens_after cycle",
    },
    {
      name: "closes_at after the last gate",
      edit: (r) => (r.missions.missions[11].closes_at = "m8"),
      error: 'closes_at "m8" which is after the last gate',
    },
    {
      name: "item id equal to an optional slug",
      edit: (r) => (r.itemFiles.m3.items[0].id = "o1"),
      error: 'item id "o1" is also a mission slug',
    },
    {
      name: "item id equal to a main slug",
      edit: (r) => (r.itemFiles.m3.items[0].id = "m4"),
      error: 'item id "m4" is also a mission slug',
    },
    {
      name: "optional with an unknown chapter",
      edit: (r) => (r.missions.missions[8].chapter = "nope"),
      error: 'mission "o1" has unknown chapter "nope"',
    },
    {
      name: "gate on an optional",
      edit: (r) => (r.gates.gates[0].mission = "o1"),
      error: 'gate mission "o1" is not a mission',
    },
    {
      name: "duplicate area slug",
      edit: (r) => (r.areas.areas[1].slug = "r1"),
      error: 'duplicate area slug "r1"',
    },
    {
      name: "area name already used (case-insensitive)",
      edit: (r) => (r.areas.areas[1].name = "REGION one"),
      error: 'area "r2" has name "REGION one" already used by area "r1"',
    },
    {
      name: "alias already used by another area",
      edit: (r) => (r.areas.areas[1].aliases = ["The REGION"]),
      error: 'area "r2" has alias "The REGION" already used by area "r1"',
    },
    {
      name: "alias equal to another area's name",
      edit: (r) => (r.areas.areas[1].aliases = ["region one"]),
      error: 'area "r2" has alias "region one" already used by area "r1"',
    },
    {
      name: "alias repeated inside one area",
      edit: (r) => (r.areas.areas[0].aliases = ["Same", "same"]),
      error: 'area "r1" has alias "same" already used by area "r1"',
    },
    {
      name: "empty alias",
      edit: (r) => (r.areas.areas[0].aliases = [" "]),
      error: "areas.yaml: areas.0.aliases.0",
    },
    {
      name: "alias with no letters or digits",
      edit: (r) => (r.areas.areas[0].aliases = ["!!!"]),
      error: 'area "r1" has alias "!!!" with no letters or digits',
    },
    {
      name: "area with an unknown parent",
      edit: (r) => (r.areas.areas[2].parent = "nope"),
      error: 'area "d1" has unknown parent "nope"',
    },
    {
      name: "area that is its own parent",
      edit: (r) => (r.areas.areas[0].parent = "r1"),
      error: 'area "r1" is its own parent',
    },
    {
      name: "area without a kind",
      edit: (r) => delete r.areas.areas[0].kind,
      error: "areas.yaml: areas.0.kind",
    },
    {
      name: "area with an unknown kind",
      edit: (r) => (r.areas.areas[0].kind = "town"),
      error: "areas.yaml: areas.0.kind",
    },
    {
      name: "county with a parent",
      edit: (r) => (r.areas.areas[3].parent = "r1"),
      error: 'area "c1" is a county and has no parent',
    },
    {
      name: "region without a parent",
      edit: (r) => delete r.areas.areas[0].parent,
      error: 'area "r1" is a region and needs a parent county',
    },
    {
      name: "region whose parent is a region",
      edit: (r) => (r.areas.areas[1].parent = "r1"),
      error: 'area "r2" is a region whose parent "r1" is not a county',
    },
    {
      name: "region whose parent is a district",
      edit: (r) => (r.areas.areas[0].parent = "d1"),
      error: 'area "r1" is a region whose parent "d1" is not a county',
    },
    {
      name: "district without a parent",
      edit: (r) => delete r.areas.areas[2].parent,
      error: 'area "d1" is a district and needs a parent',
    },
    {
      name: "district whose parent is a district",
      edit: (r) => (r.areas.areas[1].kind = "district"),
      error:
        'area "d1" is a district whose parent "r2" is a district (districts don\'t nest)',
    },
    {
      name: "district visible before its parent",
      edit: (r) => (r.areas.areas[2].visible_after_mission = "m4"),
      error: 'area "d1" is visible before its parent "r2"',
    },
    {
      name: "district visible before its county parent",
      edit: (r) => {
        r.areas.areas[2].parent = "c1";
        r.areas.areas[2].visible_after_mission = "m4";
        r.areas.areas[3].visible_after_mission = "m5";
      },
      error: 'area "d1" is visible before its parent "c1"',
    },
    {
      name: "county name already used (case-insensitive)",
      edit: (r) => (r.areas.areas[3].name = "REGION one"),
      error: 'area "c1" has name "REGION one" already used by area "r1"',
    },
    {
      name: "county alias already used by another area",
      edit: (r) => (r.areas.areas[3].aliases = ["the region"]),
      error: 'area "c1" has alias "the region" already used by area "r1"',
    },
    {
      name: "area with an unknown visible_after_mission",
      edit: (r) => (r.areas.areas[0].visible_after_mission = "nope"),
      error: 'area "r1" has unknown visible_after_mission "nope"',
    },
    {
      name: "area visible after an optional mission",
      edit: (r) => (r.areas.areas[0].visible_after_mission = "o1"),
      error: 'area "r1" has unknown visible_after_mission "o1"',
    },
    {
      name: "area without a source",
      edit: (r) => (r.areas.areas[0].sources = []),
      error: "areas.yaml: areas.0.sources",
    },
    {
      name: "area with a non-https source",
      edit: (r) => {
        r.areas.areas[0].sources = [
          { url: "http://example.com", title: "t", accessed: "2026-11-25" },
        ];
      },
      error: "areas.yaml: areas.0.sources.0.url",
    },
    {
      name: "area with an unknown field (strict)",
      edit: (r) => (r.areas.areas[0].order = 1),
      error: "areas.yaml",
    },
    {
      name: "area with an unknown evidence basis",
      edit: (r) => (r.areas.areas[0].evidence = { basis: "unknown" }),
      error: "areas.yaml: areas.0.evidence.basis",
    },
    {
      name: "item with an unknown area",
      edit: (r) => (r.itemFiles.m3.items[0].area = "nope"),
      error: 'item "a" has unknown area "nope"',
    },
    {
      name: "item whose area becomes visible after the item",
      edit: (r) => (r.itemFiles.m3.items[1].area = "r2"),
      error: 'item "b" has area "r2" which becomes visible after the item',
    },
    {
      name: "optional mission with an unknown area",
      edit: (r) => (r.missions.missions[8].area = "nope"),
      error: 'optional mission "o1" has unknown area "nope"',
    },
    {
      name: "optional mission whose area becomes visible after its opens_after",
      edit: (r) => (r.missions.missions[10].area = "r2"),
      error:
        'optional mission "o3" has area "r2" which becomes visible after its anchor "m2"',
    },
    {
      name: "optional mission opened through a chain, area after the anchor",
      edit: (r) => (r.missions.missions[9].area = "r2"),
      error:
        'optional mission "o2" has area "r2" which becomes visible after its anchor "m1"',
    },
    {
      name: "main mission with an area",
      edit: (r) => (r.missions.missions[0].area = "r1"),
      error: "missions.yaml: missions.0.area",
    },
  ];

  it.each(invalid)("rejects $name", ({ edit, error }) => {
    const raw = fixtureRaw();
    edit(raw);
    const run = () => parseCurated(raw);
    expect(run).toThrow(CuratedValidationError);
    expect(run).toThrow(error);
  });

  it("reports every issue at once", () => {
    const raw = fixtureRaw();
    raw.itemFiles.m3.items[0].visible_after_mission = "nope";
    raw.itemFiles.m7.items[0].lost_at_mission = "nope";
    try {
      parseCurated(raw);
      expect.unreachable();
    } catch (error) {
      expect((error as CuratedValidationError).issues).toHaveLength(2);
    }
  });

  it("accepts evidence on items, main missions and optional missions, and never returns it", () => {
    const raw = fixtureRaw();
    const evidence = {
      basis: "safe-bound",
      note: "Earliest plausible cutoff.",
    };
    raw.itemFiles.m3.items[0].evidence = evidence;
    raw.missions.missions[0].evidence = { basis: "two-sources" };
    raw.missions.missions[8].evidence = evidence;
    const data = parseCurated(raw);
    const output = JSON.stringify(data);
    expect(output).not.toContain('"evidence"');
    expect(output).not.toContain('"verified"');
    expect(data.items.map((i) => i.id)).toContain("a");
  });

  it("accepts opens_after equal to closes_at", () => {
    const raw = fixtureRaw();
    raw.missions.missions[8].opens_after = "m3";
    expect(() => parseCurated(raw)).not.toThrow();
  });

  it("accepts lost_at equal to visible_after and to the gate", () => {
    const raw = fixtureRaw();
    raw.itemFiles.m3.items[2].lost_at_mission = "m3";
    expect(() => parseCurated(raw)).not.toThrow();
  });

  describe("parallel groups and descriptions (ADR 0022)", () => {
    // The fixture describes m2 and m6; these tests group m5 and m6 as "g1".
    const grouped = () => {
      const raw = fixtureRaw();
      groupMissions(raw, "g1", ["m5", "m6"]);
      return raw;
    };

    it("keeps a main mission's description and group, and null elsewhere", () => {
      const { missions } = parseCurated(grouped());
      const pick = (slug: string) => {
        const m = missions.find((x) => x.slug === slug);
        return [m?.description, m?.parallelGroup];
      };
      expect(pick("m2")).toEqual(["An opening job.", null]);
      expect(pick("m5")).toEqual([null, "g1"]);
      expect(pick("m6")).toEqual(["A job in Region One.", "g1"]);
      expect(pick("m1")).toEqual([null, null]);
    });

    const words = (n: number) => Array(n).fill("word").join(" ");

    it("accepts a description of exactly 20 words", () => {
      const raw = fixtureRaw();
      raw.missions.missions[0].description = words(20);
      expect(() => parseCurated(raw)).not.toThrow();
    });

    const invalid: {
      name: string;
      edit: (raw: FixtureRaw) => void;
      error: string;
    }[] = [
      {
        name: "a description of 21 words",
        edit: (r) => (r.missions.missions[0].description = words(21)),
        error: 'mission "m1" has a description of 21 words (at most 20)',
      },
      {
        name: "a blank description",
        edit: (r) => (r.missions.missions[0].description = "  "),
        error: "missions.yaml: missions.0.description",
      },
      {
        name: "a description on an optional mission",
        edit: (r) => (r.missions.missions[8].description = "Do it."),
        error:
          "missions.yaml: missions.8.description: must not be set on an optional mission",
      },
      {
        name: "a parallel group on an optional mission",
        edit: (r) => (r.missions.missions[8].parallel_group = "g2"),
        error:
          "missions.yaml: missions.8.parallel_group: must not be set on an optional mission",
      },
      {
        name: "a parallel group that is not a slug",
        edit: (r) => (r.missions.missions[0].parallel_group = "Not A Slug"),
        error: "missions.yaml: missions.0.parallel_group",
      },
      {
        name: "a group of one mission",
        edit: (r) => delete r.missions.missions[5].parallel_group,
        error: 'parallel group "g1" has 1 mission; it needs at least 2',
      },
      {
        name: "a group whose members are not consecutive",
        edit: (r) => (r.missions.missions[7].parallel_group = "g1"),
        error: 'parallel group "g1" is not consecutive',
      },
      {
        name: "a group across two chapters",
        edit: (r) => {
          delete r.missions.missions[5].parallel_group;
          r.missions.missions[3].parallel_group = "g1";
        },
        error: 'parallel group "g1" spans more than one chapter',
      },
      {
        name: "a group holding a gate",
        edit: (r) => {
          delete r.missions.missions[4].parallel_group;
          delete r.missions.missions[5].parallel_group;
          r.missions.missions[6].parallel_group = "g2";
          r.missions.missions[7].parallel_group = "g2";
        },
        error: 'parallel group "g2" holds gate "m7"',
      },
    ];

    it.each(invalid)("rejects $name", ({ edit, error }) => {
      const raw = grouped();
      edit(raw);
      expect(() => parseCurated(raw)).toThrow(CuratedValidationError);
      expect(() => parseCurated(raw)).toThrow(error);
    });

    // A cutoff on the group's second member would count down on a mission the
    // player may already have played, unless it is the mission right after the
    // entry's own visibility (ADR 0022). Group g1 is m5 (first) and m6.
    const cutoffs: {
      name: string;
      edit: (raw: FixtureRaw) => void;
      field: string;
    }[] = [
      {
        name: "an item",
        edit: (r) => {
          r.itemFiles.m7.items[0].visible_after_mission = "m4";
          r.itemFiles.m7.items[0].lost_at_mission = "m6";
        },
        field: "lost_at_mission",
      },
      {
        name: "a POI",
        edit: (r) => (r.pois.pois[6].lost_at_mission = "m6"),
        field: "lost_at_mission",
      },
      {
        name: "the Romance stakes block",
        edit: (r) => {
          r.romance.stakes.visible_after_mission = "m4";
          r.romance.stakes.lost_at_mission = "m6";
        },
        field: "lost_at_mission",
      },
      {
        name: "an optional mission",
        edit: (r) => (r.missions.missions[10].closes_at = "m6"),
        field: "closes_at",
      },
    ];

    it.each(cutoffs)(
      "rejects a cutoff on the second member of a group: $name",
      ({ edit, field }) => {
        const raw = grouped();
        edit(raw);
        expect(() => parseCurated(raw)).toThrow(
          `has ${field} "m6", a later mission of parallel group "g1"`,
        );
      },
    );

    it.each([
      {
        name: "an item lost at the group's first mission",
        edit: (r: FixtureRaw) => {
          r.itemFiles.m7.items[0].visible_after_mission = "m4";
          r.itemFiles.m7.items[0].lost_at_mission = "m5";
        },
      },
      {
        name: "an item lost at the second member, right after its visibility",
        edit: (r: FixtureRaw) =>
          (r.itemFiles.m7.items[0].lost_at_mission = "m6"),
      },
      {
        name: "a POI lost at the second member, right after its visibility",
        edit: (r: FixtureRaw) => {
          r.pois.pois[1].lost_at_mission = "m6";
        },
      },
      {
        name: "the stakes block lost at the second member, right after its visibility",
        edit: (r: FixtureRaw) => (r.romance.stakes.lost_at_mission = "m6"),
      },
      {
        name: "an optional mission closing at the second member, right after its anchor",
        edit: (r: FixtureRaw) => (r.missions.missions[11].closes_at = "m6"),
      },
    ])("accepts $name", ({ edit }) => {
      const raw = grouped();
      edit(raw);
      expect(() => parseCurated(raw)).not.toThrow();
    });
  });

  describe("areas", () => {
    it("keeps slug, name, kind, aliases, visibility, parent and sources, in file order", () => {
      const { areas } = parseCurated(fixtureRaw());
      expect(areas).toEqual([
        {
          slug: "r1",
          name: "Region One",
          kind: "region",
          aliases: ["the Region"],
          visible_after_mission: "m1",
          parent: "c1",
          sources: [
            {
              url: "https://example.com/guide",
              title: "Example guide",
              accessed: "2026-11-25",
            },
          ],
        },
        expect.objectContaining({
          slug: "r2",
          kind: "region",
          parent: "c1",
          visible_after_mission: "m5",
        }),
        expect.objectContaining({
          slug: "d1",
          kind: "district",
          parent: "r2",
          visible_after_mission: "m6",
        }),
        expect.objectContaining({ slug: "c1", kind: "county" }),
      ]);
      expect(areas[1]).not.toHaveProperty("aliases");
      expect(areas[3]).not.toHaveProperty("parent");
    });

    it("accepts an empty areas list", () => {
      const raw = fixtureRaw();
      raw.areas.areas = [];
      raw.pois.pois = []; // a POI's area is required
      for (const entry of [
        ...raw.training.challenges,
        ...raw.collectibles.sets,
      ]) {
        delete entry.area;
      }
      expect(parseCurated(raw).areas).toEqual([]);
    });

    it("accepts evidence on an area and never returns it", () => {
      const raw = fixtureRaw();
      raw.areas.areas[0].evidence = { basis: "best-guess", note: "Why." };
      const data = parseCurated(raw);
      expect(JSON.stringify(data)).not.toContain('"evidence"');
      expect(data.areas[0].slug).toBe("r1");
    });

    it("accepts a district under a county as well as under a region", () => {
      const raw = fixtureRaw();
      raw.areas.areas[2].parent = "c1";
      raw.areas.areas[2].visible_after_mission = "m1";
      const data = parseCurated(raw);
      expect(data.areas[2]).toMatchObject({ kind: "district", parent: "c1" });
    });

    it("accepts a district visible at the same mission as its parent", () => {
      const raw = fixtureRaw();
      raw.areas.areas[2].visible_after_mission = "m5";
      expect(() => parseCurated(raw)).not.toThrow();
    });

    it("keeps an item's area and an optional mission's area, and leaves them off when unset", () => {
      const raw = fixtureRaw();
      raw.itemFiles.m7.items[0].area = "r2"; // item d, visible m5, area m5
      raw.itemFiles.m7.items[1].area = "d1"; // item e, visible m7, area m6
      raw.missions.missions[8].area = "r1"; // o1, anchor m1, area m1
      raw.missions.missions[9].area = "r1"; // o2, anchor m1 through o1
      raw.missions.missions[11].area = "r2"; // o4, anchor m5, area m5
      const data = parseCurated(raw);
      const itemArea = (id: string) =>
        data.items.find((i) => i.id === id)?.area;
      expect(itemArea("d")).toBe("r2");
      expect(itemArea("e")).toBe("d1");
      expect(data.items.find((i) => i.id === "a")).not.toHaveProperty("area");
      const optionalArea = (slug: string) =>
        data.optionalMissions.find((o) => o.slug === slug)?.area;
      expect(optionalArea("o1")).toBe("r1");
      expect(optionalArea("o2")).toBe("r1");
      expect(optionalArea("o4")).toBe("r2");
      expect(
        data.optionalMissions.find((o) => o.slug === "o3"),
      ).not.toHaveProperty("area");
    });
  });
  describe("training", () => {
    it("keeps rules and challenges in file order, without evidence", () => {
      const raw = fixtureRaw();
      raw.training.rules[2].evidence = {
        basis: "two-sources",
        note: "Why.",
      };
      raw.training.challenges[0].evidence = { basis: "first-hand" };
      const { training } = parseCurated(raw);
      expect(training.rules.map((r) => r.stat)).toEqual([
        "Strength",
        "Cardio",
        "Focus",
      ]);
      expect(training.challenges.map((c) => c.id)).toEqual(["ch1", "ch2"]);
      expect(JSON.stringify(training)).not.toContain('"evidence"');
    });

    it("rejects places left in training.yaml (they live in pois.yaml)", () => {
      const raw = fixtureRaw() as unknown as {
        training: Record<string, unknown>;
      };
      raw.training.places = [];
      expect(() => parseCurated(raw as unknown as FixtureRaw)).toThrow(
        "training.yaml",
      );
    });

    const invalid: {
      name: string;
      edit: (raw: FixtureRaw) => void;
      error: string;
    }[] = [
      {
        name: "a rule without visible_after_mission",
        edit: (r) => delete r.training.rules[0].visible_after_mission,
        error: "training.yaml: rules.0.visible_after_mission",
      },
      {
        name: "a challenge without visible_after_mission",
        edit: (r) => delete r.training.challenges[0].visible_after_mission,
        error: "training.yaml: challenges.0.visible_after_mission",
      },
      {
        name: "a challenge without sources",
        edit: (r) => delete r.training.challenges[0].sources,
        error: "training.yaml: challenges.0.sources",
      },
      {
        name: "a rule with an unknown stat",
        edit: (r) => (r.training.rules[0].stat = "Luck"),
        error: "training.yaml: rules.0.stat",
      },
      {
        name: "a challenge with a blank requirement",
        edit: (r) => (r.training.challenges[0].requirement = "  "),
        error: "training.yaml: challenges.0.requirement",
      },
      {
        name: "a rule with an unknown visible_after_mission",
        edit: (r) => (r.training.rules[0].visible_after_mission = "nope"),
        error: 'rule "Strength" has unknown visible_after_mission "nope"',
      },
      {
        name: "a challenge with an unknown visible_after_mission",
        edit: (r) => (r.training.challenges[0].visible_after_mission = "nope"),
        error: 'challenge "ch1" has unknown visible_after_mission "nope"',
      },
      {
        name: "a rule with an unknown area",
        edit: (r) => (r.training.rules[0].area = "nope"),
        error: 'rule "Strength" has unknown area "nope"',
      },
      {
        name: "a challenge whose area becomes visible after it",
        edit: (r) => (r.training.challenges[0].area = "r2"),
        error:
          'challenge "ch1" has area "r2" which becomes visible after the entry',
      },
      {
        name: "a rule whose area becomes visible after it",
        edit: (r) => (r.training.rules[0].area = "r2"),
        error: 'rule "Strength" has area "r2" which becomes visible after',
      },
      {
        name: "two rules for one stat",
        edit: (r) => (r.training.rules[1].stat = "Strength"),
        error: 'training.yaml: duplicate rule for stat "Strength"',
      },
      {
        name: "two challenges with one id",
        edit: (r) => (r.training.challenges[1].id = "ch1"),
        error: 'training.yaml: duplicate challenge id "ch1"',
      },
      {
        name: "a challenge id that is an item id",
        edit: (r) => (r.training.challenges[0].id = "a"),
        error: 'training.yaml: challenge id "a" is also an item id',
      },
      {
        name: "a challenge id that is an optional mission slug",
        edit: (r) => (r.training.challenges[0].id = "o3"),
        error: 'training.yaml: challenge id "o3" is also a mission slug',
      },
      {
        name: "a challenge id that is a main mission slug",
        edit: (r) => (r.training.challenges[0].id = "m4"),
        error: 'training.yaml: challenge id "m4" is also a mission slug',
      },
    ];

    it.each(invalid)("rejects $name", ({ edit, error }) => {
      const raw = fixtureRaw();
      edit(raw);
      const run = () => parseCurated(raw);
      expect(run).toThrow(CuratedValidationError);
      expect(run).toThrow(error);
    });

    it("rejects a file missing a section", () => {
      const raw = fixtureRaw();
      delete (raw.training as Partial<FixtureRaw["training"]>).challenges;
      expect(() => parseCurated(raw)).toThrow("training.yaml: challenges");
    });

    it("accepts an area visible at the same mission as a challenge", () => {
      const raw = fixtureRaw();
      raw.training.challenges[1].area = "r2";
      raw.training.challenges[1].visible_after_mission = "m5";
      expect(() => parseCurated(raw)).not.toThrow();
    });
  });
  describe("points of interest", () => {
    it("keeps every kind in file order with its fields, and without evidence", () => {
      const { pois } = parseCurated(fixtureRaw());
      expect(pois.map((p) => [p.id, p.kind])).toEqual([
        ["p1", "training"],
        ["p2", "training"],
        ["sh1", "shop"],
        ["sh2", "shop"],
        ["sf1", "safehouse"],
        ["sv1", "service"],
        ["ac1", "activity"],
        ["lm1", "landmark"],
        ["vp1", "viewpoint"],
        ["ee1", "easter-egg"],
      ]);
      expect(pois[0]).toMatchObject({
        name: "Place p1",
        stats: ["Strength"],
        fee: "$100",
        area: "r1",
        visible_after_mission: "m1",
      });
      expect(pois[1]).toMatchObject({
        stats: ["Strength", "Cardio"],
        lost_at_mission: "m7",
      });
      expect(pois[2]).toMatchObject({ subtype: "clothing" });
      expect(pois[3]).toMatchObject({ subtype: "weapons", fee: "$50" });
      expect(pois[7]).toMatchObject({
        description: "A quiet corner worth a look.",
      });
      expect(pois[0]).not.toHaveProperty("description");
      expect(pois[2]).not.toHaveProperty("lost_at_mission");
      expect(JSON.stringify(pois)).not.toContain('"evidence"');
    });

    it("accepts every shop subtype, and an empty list", () => {
      for (const subtype of ["clothing", "weapons", "vehicle-mods", "other"]) {
        const raw = fixtureRaw();
        raw.pois.pois[2].subtype = subtype;
        expect(() => parseCurated(raw), subtype).not.toThrow();
      }
      const raw = fixtureRaw();
      raw.pois.pois = [];
      expect(parseCurated(raw).pois).toEqual([]);
    });

    it("accepts a POI lost at the mission it shows, and an area visible at the same mission", () => {
      const raw = fixtureRaw();
      raw.pois.pois[1].lost_at_mission = "m5"; // p2 shows at m5
      raw.pois.pois[3].area = "r2"; // sh2 shows at m5, r2 shows at m5
      expect(() => parseCurated(raw)).not.toThrow();
    });

    const invalid: {
      name: string;
      edit: (raw: FixtureRaw) => void;
      error: string;
    }[] = [
      {
        name: "a POI without visible_after_mission",
        edit: (r) => delete r.pois.pois[0].visible_after_mission,
        error: "pois.yaml: pois.0.visible_after_mission",
      },
      {
        name: "a POI without an area",
        edit: (r) => delete r.pois.pois[4].area,
        error: "pois.yaml: pois.4.area",
      },
      {
        name: "a POI without a source",
        edit: (r) => (r.pois.pois[0].sources = []),
        error: "pois.yaml: pois.0.sources",
      },
      {
        name: "a POI with a non-https source",
        edit: (r) => {
          r.pois.pois[0].sources = [
            { url: "http://example.com", title: "t", accessed: "2026-11-29" },
          ];
        },
        error: "pois.yaml: pois.0.sources.0.url",
      },
      {
        name: "a POI id that is not a slug",
        edit: (r) => (r.pois.pois[0].id = "Place One"),
        error: "pois.yaml: pois.0.id",
      },
      {
        name: "an unknown kind",
        edit: (r) => (r.pois.pois[4].kind = "gym"),
        error: "pois.yaml: pois.4.kind",
      },
      {
        name: "an unknown field (strict)",
        edit: (r) => (r.pois.pois[0].confidence = "low"),
        error: "pois.yaml",
      },
      {
        name: "an unknown evidence basis",
        edit: (r) => (r.pois.pois[0].evidence = { basis: "unknown" }),
        error: "pois.yaml: pois.0.evidence.basis",
      },
      {
        name: "a shop with a subtype outside the list",
        edit: (r) => (r.pois.pois[2].subtype = "bakery"),
        error: "pois.yaml: pois.2.subtype",
      },
      {
        name: "a shop with no subtype",
        edit: (r) => delete r.pois.pois[2].subtype,
        error: 'poi "sh1" is a shop and needs a subtype',
      },
      {
        name: "a subtype on a training POI",
        edit: (r) => (r.pois.pois[0].subtype = "other"),
        error: 'poi "p1" has a subtype but is not a shop',
      },
      {
        name: "a subtype on a discovery POI",
        edit: (r) => (r.pois.pois[9].subtype = "other"),
        error: 'poi "ee1" has a subtype but is not a shop',
      },
      {
        name: "a training POI with no stats",
        edit: (r) => delete r.pois.pois[0].stats,
        error: 'poi "p1" is a training place and needs stats',
      },
      {
        name: "a training POI with an empty stats list",
        edit: (r) => (r.pois.pois[0].stats = []),
        error: 'poi "p1" is a training place and needs stats',
      },
      {
        name: "a training POI with an unknown stat",
        edit: (r) => (r.pois.pois[0].stats = ["Luck"]),
        error: "pois.yaml: pois.0.stats.0",
      },
      {
        name: "a training POI naming a stat twice",
        edit: (r) => (r.pois.pois[0].stats = ["Cardio", "Cardio"]),
        error: 'poi "p1" lists stat "Cardio" twice',
      },
      {
        name: "a training POI with no fee",
        edit: (r) => delete r.pois.pois[1].fee,
        error: 'poi "p2" is a training place and needs a fee',
      },
      {
        name: "a POI with an unknown area",
        edit: (r) => (r.pois.pois[0].area = "nope"),
        error: 'poi "p1" has unknown area "nope"',
      },
      {
        name: "a POI whose area becomes visible after it",
        edit: (r) => (r.pois.pois[0].area = "d1"),
        error: 'poi "p1" has area "d1" which becomes visible after the POI',
      },
      {
        name: "a POI visible after an optional mission",
        edit: (r) => (r.pois.pois[0].visible_after_mission = "o1"),
        error: 'poi "p1" has unknown visible_after_mission "o1"',
      },
      {
        name: "a POI with an unknown lost_at_mission",
        edit: (r) => (r.pois.pois[0].lost_at_mission = "nope"),
        error: 'poi "p1" has unknown lost_at_mission "nope"',
      },
      {
        name: "a POI lost before it becomes visible",
        edit: (r) => (r.pois.pois[1].lost_at_mission = "m4"),
        error: 'poi "p2" is lost before it becomes visible',
      },
      {
        name: "two POIs with one id",
        edit: (r) => (r.pois.pois[1].id = "p1"),
        error: 'pois.yaml: duplicate poi id "p1"',
      },
      {
        name: "a POI id that is an item id",
        edit: (r) => (r.pois.pois[0].id = "a"),
        error: 'pois.yaml: poi id "a" is also an item id',
      },
      {
        name: "a POI id that is an optional mission slug",
        edit: (r) => (r.pois.pois[0].id = "o3"),
        error: 'pois.yaml: poi id "o3" is also a mission slug',
      },
      {
        name: "a POI id that is a main mission slug",
        edit: (r) => (r.pois.pois[0].id = "m4"),
        error: 'pois.yaml: poi id "m4" is also a mission slug',
      },
      {
        name: "a POI id that is a challenge id",
        edit: (r) => (r.pois.pois[0].id = "ch1"),
        error: 'pois.yaml: poi id "ch1" is also a challenge id',
      },
      {
        name: "a POI id that is a trophy id",
        edit: (r) => (r.pois.pois[0].id = "tr1"),
        error: 'pois.yaml: poi id "tr1" is also a trophy id',
      },
      {
        name: "a POI id that is a collectible set id",
        edit: (r) => (r.pois.pois[0].id = "s1"),
        error: 'pois.yaml: poi id "s1" is also a set id',
      },
    ];

    it.each(invalid)("rejects $name", ({ edit, error }) => {
      const raw = fixtureRaw();
      edit(raw);
      const run = () => parseCurated(raw);
      expect(run).toThrow(CuratedValidationError);
      expect(run).toThrow(error);
    });

    it("rejects a file missing the list", () => {
      const raw = fixtureRaw();
      delete (raw.pois as Partial<FixtureRaw["pois"]>).pois;
      expect(() => parseCurated(raw)).toThrow("pois.yaml: pois");
    });

    describe("an item's poi", () => {
      // Item e is visible at m7, after shop sh2 (m5, region r2).
      const link = (raw: FixtureRaw, poi: string) => {
        raw.itemFiles.m7.items[1].poi = poi;
      };

      it("is kept, and the item shows no earlier than the POI", () => {
        const raw = fixtureRaw();
        link(raw, "sh2");
        raw.itemFiles.m7.items[0].poi = "sh2"; // item d, visible m5, the same mission
        const { items } = parseCurated(raw);
        expect(items.find((i) => i.id === "e")?.poi).toBe("sh2");
        expect(items.find((i) => i.id === "d")?.poi).toBe("sh2");
        expect(items.find((i) => i.id === "a")).not.toHaveProperty("poi");
      });

      it("gives the item the POI's area, so the Map places it there", () => {
        const raw = fixtureRaw();
        link(raw, "sh2");
        delete raw.itemFiles.m7.items[1].area;
        const { items } = parseCurated(raw);
        expect(items.find((i) => i.id === "e")?.area).toBe("r2");
      });

      const badLinks: {
        name: string;
        edit: (raw: FixtureRaw) => void;
        error: string;
      }[] = [
        {
          name: "an unknown POI",
          edit: (r) => link(r, "nope"),
          error: 'item "e" has unknown poi "nope"',
        },
        {
          name: "a poi id that is not a slug",
          edit: (r) => link(r, "Place Two"),
          error: "items/m7.yaml: items.1.poi",
        },
        {
          name: "both a poi and an area",
          edit: (r) => {
            link(r, "sh2");
            r.itemFiles.m7.items[1].area = "r2";
          },
          error: 'item "e" has both poi and area',
        },
        {
          name: "a poi that shows after the item",
          edit: (r) => (r.itemFiles.m3.items[0].poi = "sh2"),
          error: 'item "a" becomes visible before its poi "sh2"',
        },
      ];

      it.each(badLinks)("rejects $name", ({ edit, error }) => {
        const raw = fixtureRaw();
        edit(raw);
        const run = () => parseCurated(raw);
        expect(run).toThrow(CuratedValidationError);
        expect(run).toThrow(error);
      });
    });
  });
  describe("romance.yaml (ADR 0019)", () => {
    it("keeps the levels, lists and stakes in file order, without evidence", () => {
      const { romance } = parseCurated(fixtureRaw());
      expect(romance.levels.map((l) => [l.id, l.level, l.name])).toEqual([
        ["romance-level-1", 1, "Meter one"],
        ["romance-level-2", 2, "Meter two"],
        ["romance-level-3", 3, "Meter three"],
        ["romance-level-4", 4, "Meter four"],
      ]);
      expect(romance.levels[0]).toMatchObject({
        summary: "Summary of level 1.",
        visible_after_mission: "m1",
      });
      expect(
        romance.raises.map((e) => [e.id, e.visible_after_mission]),
      ).toEqual([
        ["romance-raise-1", "m1"],
        ["romance-raise-2", "m5"],
      ]);
      expect(romance.lowers.map((e) => e.text)).toEqual(["Ignore her texts."]);
      expect(romance.stakes).toMatchObject({
        id: "romance-stakes",
        before_gate: "m7",
        visible_after_mission: "m5",
        lost_at_mission: "m7",
        lines: [
          "Reach level three before the talk.",
          "Neglect costs one ending.",
        ],
      });
      expect(JSON.stringify(romance)).not.toContain('"evidence"');
    });

    const invalid: {
      name: string;
      edit: (raw: FixtureRaw) => void;
      error: string;
    }[] = [
      {
        name: "a level without visible_after_mission",
        edit: (r) => delete r.romance.levels[0].visible_after_mission,
        error: "romance.yaml: levels.0.visible_after_mission",
      },
      {
        name: "a raise without visible_after_mission",
        edit: (r) => delete r.romance.raises[1].visible_after_mission,
        error: "romance.yaml: raises.1.visible_after_mission",
      },
      {
        name: "a lower without visible_after_mission",
        edit: (r) => delete r.romance.lowers[0].visible_after_mission,
        error: "romance.yaml: lowers.0.visible_after_mission",
      },
      {
        name: "the stakes without visible_after_mission",
        edit: (r) => delete r.romance.stakes.visible_after_mission,
        error: "romance.yaml: stakes.visible_after_mission",
      },
      {
        name: "a level without a source",
        edit: (r) => (r.romance.levels[0].sources = []),
        error: "romance.yaml: levels.0.sources",
      },
      {
        name: "a raise without a source",
        edit: (r) => (r.romance.raises[0].sources = []),
        error: "romance.yaml: raises.0.sources",
      },
      {
        name: "the stakes without a source",
        edit: (r) => (r.romance.stakes.sources = []),
        error: "romance.yaml: stakes.sources",
      },
      {
        name: "a non-https source",
        edit: (r) => {
          r.romance.lowers[0].sources = [
            { url: "http://example.com", title: "t", accessed: "2026-11-30" },
          ];
        },
        error: "romance.yaml: lowers.0.sources.0.url",
      },
      {
        name: "a level without evidence",
        edit: (r) => delete r.romance.levels[2].evidence,
        error: "romance.yaml: levels.2.evidence",
      },
      {
        name: "a raise without evidence",
        edit: (r) => delete r.romance.raises[0].evidence,
        error: "romance.yaml: raises.0.evidence",
      },
      {
        name: "the stakes without evidence",
        edit: (r) => delete r.romance.stakes.evidence,
        error: "romance.yaml: stakes.evidence",
      },
      {
        name: "evidence with no note",
        edit: (r) => (r.romance.levels[0].evidence = { basis: "two-sources" }),
        error: "romance.yaml: levels.0.evidence.note",
      },
      {
        name: "evidence with a blank note",
        edit: (r) =>
          (r.romance.lowers[0].evidence = {
            basis: "two-sources",
            note: "   ",
          }),
        error: "romance.yaml: lowers.0.evidence.note",
      },
      {
        name: "an unknown evidence basis",
        edit: (r) =>
          (r.romance.raises[0].evidence = { basis: "hunch", note: "Why." }),
        error: "romance.yaml: raises.0.evidence.basis",
      },
      {
        name: "an unknown field on a level (strict)",
        edit: (r) => (r.romance.levels[0].confidence = "low"),
        error: 'romance.yaml: levels.0: Unrecognized key: "confidence"',
      },
      {
        name: "an unknown field on a raise (strict)",
        edit: (r) => (r.romance.raises[0].confidence = "low"),
        error: 'romance.yaml: raises.0: Unrecognized key: "confidence"',
      },
      {
        name: "the stakes without before_gate",
        edit: (r) => delete r.romance.stakes.before_gate,
        error: "romance.yaml: stakes.before_gate",
      },
      {
        name: "an unknown field at the top of the file (strict)",
        edit: (r) => ((r.romance as Record<string, unknown>).ending = []),
        error: 'romance.yaml: Unrecognized key: "ending"',
      },
      {
        name: "stakes with no lines",
        edit: (r) => (r.romance.stakes.lines = []),
        error: "romance.yaml: stakes.lines",
      },
      {
        name: "stakes with a blank line",
        edit: (r) => (r.romance.stakes.lines = ["Fine.", "  "]),
        error: "romance.yaml: stakes.lines.1",
      },
      {
        name: "a raise with no text",
        edit: (r) => delete r.romance.raises[0].text,
        error: "romance.yaml: raises.0.text",
      },
      {
        name: "a level with no summary",
        edit: (r) => delete r.romance.levels[0].summary,
        error: "romance.yaml: levels.0.summary",
      },
      {
        name: "an id that is not a slug",
        edit: (r) => (r.romance.raises[0].id = "Raise One"),
        error: "romance.yaml: raises.0.id",
      },
      {
        name: "a level number outside 1 to 4",
        edit: (r) => (r.romance.levels[3].level = 5),
        error: "romance.yaml: levels.3.level",
      },
      {
        name: "a level list that is not 1 to 4 in order",
        edit: (r) => r.romance.levels.reverse(),
        error:
          "romance.yaml: levels: must be levels 1 to 4 once each, in order",
      },
      {
        name: "a level repeated",
        edit: (r) => (r.romance.levels[3].level = 3),
        error:
          "romance.yaml: levels: must be levels 1 to 4 once each, in order",
      },
      {
        name: "a missing level",
        edit: (r) => r.romance.levels.pop(),
        error:
          "romance.yaml: levels: must be levels 1 to 4 once each, in order",
      },
      {
        name: "level 2 without a name",
        edit: (r) => delete r.romance.levels[1].name,
        error: "romance.yaml: levels.1.name",
      },
      {
        name: "level 1 without a name",
        edit: (r) => delete r.romance.levels[0].name,
        error: "romance.yaml: levels.0.name",
      },
      {
        name: "level 4 without a name",
        edit: (r) => delete r.romance.levels[3].name,
        error: "romance.yaml: levels.3.name",
      },
      {
        name: "a level visible after an unknown mission",
        edit: (r) => (r.romance.levels[0].visible_after_mission = "nope"),
        error:
          'romance.yaml: level "romance-level-1" has unknown visible_after_mission "nope"',
      },
      {
        name: "a raise visible after an optional mission",
        edit: (r) => (r.romance.raises[0].visible_after_mission = "o1"),
        error:
          'romance.yaml: raise "romance-raise-1" has unknown visible_after_mission "o1"',
      },
      {
        name: "a lower visible after an unknown mission",
        edit: (r) => (r.romance.lowers[0].visible_after_mission = "nope"),
        error:
          'romance.yaml: lower "romance-lower-1" has unknown visible_after_mission "nope"',
      },
      {
        name: "the stakes visible after an unknown mission",
        edit: (r) => (r.romance.stakes.visible_after_mission = "nope"),
        error:
          'romance.yaml: stakes "romance-stakes" has unknown visible_after_mission "nope"',
      },
      {
        name: "the stakes with a before_gate that is not a gate",
        edit: (r) => (r.romance.stakes.before_gate = "m6"),
        error:
          'romance.yaml: stakes "romance-stakes" has before_gate "m6" which is not a gate',
      },
      {
        name: "the stakes with an unknown before_gate",
        edit: (r) => (r.romance.stakes.before_gate = "nope"),
        error:
          'romance.yaml: stakes "romance-stakes" has before_gate "nope" which is not a gate',
      },
      {
        name: "the stakes before a gate that is not the first at or after them",
        edit: (r) => {
          r.romance.stakes.visible_after_mission = "m2"; // the m3 gate comes first
          r.romance.stakes.lost_at_mission = "m3";
        },
        error:
          'romance.yaml: stakes "romance-stakes" has before_gate "m7" but the first gate at or after "m2" is "m3"',
      },
      {
        name: "the stakes visible after their before_gate",
        edit: (r) => (r.romance.stakes.before_gate = "m3"),
        error:
          'romance.yaml: stakes "romance-stakes" has before_gate "m3" but the first gate at or after "m5" is "m7"',
      },
      {
        name: "the stakes with an unknown lost_at_mission",
        edit: (r) => (r.romance.stakes.lost_at_mission = "nope"),
        error:
          'romance.yaml: stakes "romance-stakes" has unknown lost_at_mission "nope"',
      },
      {
        name: "the stakes lost before they become visible",
        edit: (r) => (r.romance.stakes.lost_at_mission = "m4"),
        error:
          'romance.yaml: stakes "romance-stakes" is lost before it becomes visible',
      },
      {
        name: "the stakes lost after their before_gate",
        edit: (r) => (r.romance.stakes.lost_at_mission = "m8"),
        error:
          'romance.yaml: stakes "romance-stakes" is lost after its before_gate',
      },
      {
        name: "two raises with one id",
        edit: (r) => (r.romance.raises[1].id = "romance-raise-1"),
        error: 'romance.yaml: duplicate id "romance-raise-1"',
      },
      {
        name: "a lower with a raise's id",
        edit: (r) => (r.romance.lowers[0].id = "romance-raise-2"),
        error: 'romance.yaml: duplicate id "romance-raise-2"',
      },
      {
        name: "the stakes with a level's id",
        edit: (r) => (r.romance.stakes.id = "romance-level-1"),
        error: 'romance.yaml: duplicate id "romance-level-1"',
      },
      {
        name: "a romance id that is a profile tier id",
        edit: (r) => (r.romance.raises[0].id = "profile-violent"),
        error: 'romance.yaml: id "profile-violent" is also a profile id',
      },
    ];

    it.each(invalid)("rejects $name", ({ edit, error }) => {
      const raw = fixtureRaw();
      edit(raw);
      const run = () => parseCurated(raw);
      expect(run).toThrow(CuratedValidationError);
      expect(run).toThrow(error);
    });

    it("rejects a file missing a list or the stakes", () => {
      for (const key of ["levels", "raises", "lowers", "stakes"] as const) {
        const raw = fixtureRaw();
        delete (raw.romance as Partial<FixtureRaw["romance"]>)[key];
        expect(() => parseCurated(raw), key).toThrow(`romance.yaml: ${key}`);
      }
    });

    it("accepts empty raise and lower lists, and a stakes block on the first mission", () => {
      const raw = fixtureRaw();
      raw.romance.raises = [];
      raw.romance.lowers = [];
      raw.romance.stakes.visible_after_mission = "m1";
      raw.romance.stakes.before_gate = "m3";
      raw.romance.stakes.lost_at_mission = "m3";
      const { romance } = parseCurated(raw);
      expect(romance.raises).toEqual([]);
      expect(romance.lowers).toEqual([]);
    });

    it("accepts a stakes block with no lost_at_mission, and one standing on its gate", () => {
      const raw = fixtureRaw();
      delete raw.romance.stakes.lost_at_mission;
      expect(parseCurated(raw).romance.stakes).not.toHaveProperty(
        "lost_at_mission",
      );
      const standing = fixtureRaw();
      standing.romance.stakes.visible_after_mission = "m7";
      standing.romance.stakes.lost_at_mission = "m7";
      expect(parseCurated(standing).romance.stakes.before_gate).toBe("m7");
    });
  });

  describe("criminal-profile.yaml (ADR 0019)", () => {
    it("keeps the five tiers in order, without evidence", () => {
      const { criminalProfile } = parseCurated(fixtureRaw());
      expect(
        criminalProfile.tiers.map((t) => [
          t.id,
          t.tier,
          t.visible_after_mission,
        ]),
      ).toEqual([
        ["profile-professional", "Professional", "m1"],
        ["profile-hardened", "Hardened", "m1"],
        ["profile-violent", "Violent", "m3"],
        ["profile-psycho", "Psycho", "m3"],
        ["profile-irredeemable", "Irredeemable", "m7"],
      ]);
      expect(criminalProfile.tiers[0]).toMatchObject({
        moves: "What moves you to Professional.",
        effects: "What Professional does in play.",
      });
      expect(JSON.stringify(criminalProfile)).not.toContain('"evidence"');
    });

    const invalid: {
      name: string;
      edit: (raw: FixtureRaw) => void;
      error: string;
    }[] = [
      {
        name: "a tier without visible_after_mission",
        edit: (r) => delete r.criminalProfile.tiers[0].visible_after_mission,
        error: "criminal-profile.yaml: tiers.0.visible_after_mission",
      },
      {
        name: "a tier without a source",
        edit: (r) => (r.criminalProfile.tiers[1].sources = []),
        error: "criminal-profile.yaml: tiers.1.sources",
      },
      {
        name: "a tier with a non-https source",
        edit: (r) => {
          r.criminalProfile.tiers[0].sources = [
            { url: "http://example.com", title: "t", accessed: "2026-11-30" },
          ];
        },
        error: "criminal-profile.yaml: tiers.0.sources.0.url",
      },
      {
        name: "a tier without evidence",
        edit: (r) => delete r.criminalProfile.tiers[2].evidence,
        error: "criminal-profile.yaml: tiers.2.evidence",
      },
      {
        name: "evidence with a blank note",
        edit: (r) =>
          (r.criminalProfile.tiers[2].evidence = {
            basis: "explicit-source",
            note: " ",
          }),
        error: "criminal-profile.yaml: tiers.2.evidence.note",
      },
      {
        name: "an unknown field (an ending, say)",
        edit: (r) => (r.criminalProfile.tiers[4].ending = "none"),
        error: 'criminal-profile.yaml: tiers.4: Unrecognized key: "ending"',
      },
      {
        name: "a tier outside the five",
        edit: (r) => (r.criminalProfile.tiers[3].tier = "Saint"),
        error: "criminal-profile.yaml: tiers.3.tier",
      },
      {
        name: "a tier with no moves",
        edit: (r) => delete r.criminalProfile.tiers[0].moves,
        error: "criminal-profile.yaml: tiers.0.moves",
      },
      {
        name: "a tier with no effects",
        edit: (r) => delete r.criminalProfile.tiers[0].effects,
        error: "criminal-profile.yaml: tiers.0.effects",
      },
      {
        name: "a tier id that is not a slug",
        edit: (r) => (r.criminalProfile.tiers[0].id = "Profile One"),
        error: "criminal-profile.yaml: tiers.0.id",
      },
      {
        name: "a tier listed twice",
        edit: (r) => (r.criminalProfile.tiers[4].tier = "Psycho"),
        error:
          "criminal-profile.yaml: tiers: must be Professional, Hardened, Violent, Psycho and Irredeemable once each, in order",
      },
      {
        name: "tiers out of order",
        edit: (r) => r.criminalProfile.tiers.reverse(),
        error:
          "criminal-profile.yaml: tiers: must be Professional, Hardened, Violent, Psycho and Irredeemable once each, in order",
      },
      {
        name: "a missing tier",
        edit: (r) => r.criminalProfile.tiers.splice(1, 1),
        error:
          "criminal-profile.yaml: tiers: must be Professional, Hardened, Violent, Psycho and Irredeemable once each, in order",
      },
      {
        name: "a tier visible after an unknown mission",
        edit: (r) => (r.criminalProfile.tiers[0].visible_after_mission = "x"),
        error:
          'criminal-profile.yaml: tier "profile-professional" has unknown visible_after_mission "x"',
      },
      {
        name: "a tier visible after an optional mission",
        edit: (r) => (r.criminalProfile.tiers[1].visible_after_mission = "o2"),
        error:
          'criminal-profile.yaml: tier "profile-hardened" has unknown visible_after_mission "o2"',
      },
      {
        name: "two tiers with one id",
        edit: (r) => (r.criminalProfile.tiers[1].id = "profile-professional"),
        error: 'criminal-profile.yaml: duplicate id "profile-professional"',
      },
      {
        name: "a tier id that is a romance id",
        edit: (r) => (r.criminalProfile.tiers[0].id = "romance-raise-1"),
        error:
          'criminal-profile.yaml: id "romance-raise-1" is also a romance id',
      },
    ];

    it.each(invalid)("rejects $name", ({ edit, error }) => {
      const raw = fixtureRaw();
      edit(raw);
      const run = () => parseCurated(raw);
      expect(run).toThrow(CuratedValidationError);
      expect(run).toThrow(error);
    });

    it("rejects a file missing the list", () => {
      const raw = fixtureRaw();
      delete (raw.criminalProfile as Partial<FixtureRaw["criminalProfile"]>)
        .tiers;
      expect(() => parseCurated(raw)).toThrow("criminal-profile.yaml: tiers");
    });
  });

  describe("one id space across the two new files", () => {
    // Every id the new files carry shares item_checks' key space (items,
    // missions, challenges, trophies, sets) and the POI ids.
    const targets: [id: string, what: string][] = [
      ["a", "an item id"],
      ["m4", "a mission slug"],
      ["o3", "a mission slug"],
      ["ch1", "a challenge id"],
      ["tr1", "a trophy id"],
      ["s1", "a set id"],
      ["p1", "a poi id"],
    ];
    const files: [file: string, set: (raw: FixtureRaw, id: string) => void][] =
      [
        ["romance.yaml", (r, id) => (r.romance.raises[0].id = id)],
        ["romance.yaml", (r, id) => (r.romance.levels[0].id = id)],
        ["romance.yaml", (r, id) => (r.romance.lowers[0].id = id)],
        ["romance.yaml", (r, id) => (r.romance.stakes.id = id)],
        [
          "criminal-profile.yaml",
          (r, id) => (r.criminalProfile.tiers[0].id = id),
        ],
      ];

    it.each(
      files.flatMap(([file, set], i) =>
        targets.map(([id, what]) => ({ file, set, id, what, i })),
      ),
    )(
      "rejects entry $i of $file with id $id ($what)",
      ({ file, set, id, what }) => {
        const raw = fixtureRaw();
        set(raw, id);
        const run = () => parseCurated(raw);
        expect(run).toThrow(CuratedValidationError);
        expect(run).toThrow(`${file}: id "${id}" is also ${what}`);
      },
    );
  });

  describe("the romance flag", () => {
    // The fixture flags item a (items/m3.yaml index 0) and optional o3.
    it("is accepted on an item and on an optional mission, and kept", () => {
      const data = parseCurated(fixtureRaw());
      expect(data.items.find((i) => i.id === "a")?.romance).toBe(true);
      expect(data.items.find((i) => i.id === "b")).not.toHaveProperty(
        "romance",
      );
      expect(data.optionalMissions.find((o) => o.slug === "o3")?.romance).toBe(
        true,
      );
      expect(
        data.optionalMissions.find((o) => o.slug === "o1"),
      ).not.toHaveProperty("romance");
    });

    it("is rejected on a main mission", () => {
      const raw = fixtureRaw();
      raw.missions.missions[0].romance = true;
      expect(() => parseCurated(raw)).toThrow(
        "missions.yaml: missions.0.romance: must not be set on a main mission",
      );
    });

    it.each([
      {
        name: "an item",
        edit: (r: FixtureRaw) => (r.itemFiles.m3.items[0].romance = false),
        error: "items/m3.yaml: items.0.romance",
      },
      {
        name: "an item (a string)",
        edit: (r: FixtureRaw) => (r.itemFiles.m3.items[0].romance = "yes"),
        error: "items/m3.yaml: items.0.romance",
      },
      {
        name: "an optional mission",
        edit: (r: FixtureRaw) => (r.missions.missions[8].romance = false),
        error: "missions.yaml: missions.8.romance",
      },
      {
        name: "an optional mission (a number)",
        edit: (r: FixtureRaw) => (r.missions.missions[8].romance = 1),
        error: "missions.yaml: missions.8.romance",
      },
    ])("rejects any value but true on $name", ({ edit, error }) => {
      const raw = fixtureRaw();
      edit(raw);
      expect(() => parseCurated(raw)).toThrow(error);
    });

    // Every other schema is strict, so the flag is an unknown key there.
    it.each([
      {
        name: "a POI",
        edit: (r: FixtureRaw) => (r.pois.pois[0].romance = true),
        error: 'pois.yaml: pois.0: Unrecognized key: "romance"',
      },
      {
        name: "a trophy",
        edit: (r: FixtureRaw) => (r.trophies.trophies[0].romance = true),
        error: 'trophies.yaml: trophies.0: Unrecognized key: "romance"',
      },
      {
        name: "a collectible set",
        edit: (r: FixtureRaw) => (r.collectibles.sets[0].romance = true),
        error: 'collectibles.yaml: sets.0: Unrecognized key: "romance"',
      },
      {
        name: "an area",
        edit: (r: FixtureRaw) => (r.areas.areas[0].romance = true),
        error: 'areas.yaml: areas.0: Unrecognized key: "romance"',
      },
      {
        name: "a training rule",
        edit: (r: FixtureRaw) => (r.training.rules[0].romance = true),
        error: 'training.yaml: rules.0: Unrecognized key: "romance"',
      },
      {
        name: "a training challenge",
        edit: (r: FixtureRaw) => (r.training.challenges[0].romance = true),
        error: 'training.yaml: challenges.0: Unrecognized key: "romance"',
      },
      {
        name: "a romance level",
        edit: (r: FixtureRaw) => (r.romance.levels[0].romance = true),
        error: 'romance.yaml: levels.0: Unrecognized key: "romance"',
      },
      {
        name: "the romance stakes",
        edit: (r: FixtureRaw) => (r.romance.stakes.romance = true),
        error: 'romance.yaml: stakes: Unrecognized key: "romance"',
      },
      {
        name: "a profile tier",
        edit: (r: FixtureRaw) => (r.criminalProfile.tiers[0].romance = true),
        error: 'criminal-profile.yaml: tiers.0: Unrecognized key: "romance"',
      },
    ])("is rejected on $name", ({ edit, error }) => {
      const raw = fixtureRaw();
      edit(raw);
      expect(() => parseCurated(raw)).toThrow(error);
    });
  });
  describe("requires (ADR 0021)", () => {
    it.each(["ultimate", "gta-plus"])(
      "is accepted on an item and on a POI, and kept (%s)",
      (edition) => {
        const raw = fixtureRaw();
        raw.itemFiles.m3.items[0].requires = edition;
        raw.pois.pois[0].requires = edition;
        const data = parseCurated(raw);
        expect(data.items.find((i) => i.id === "a")?.requires).toBe(edition);
        expect(data.pois.find((p) => p.id === "p1")?.requires).toBe(edition);
        expect(data.items.find((i) => i.id === "b")).not.toHaveProperty(
          "requires",
        );
      },
    );

    it.each([
      {
        name: "an item with an unknown edition",
        edit: (r: FixtureRaw) => (r.itemFiles.m3.items[0].requires = "deluxe"),
        error: "items/m3.yaml: items.0.requires",
      },
      {
        name: "an item with a wrong-case edition",
        edit: (r: FixtureRaw) =>
          (r.itemFiles.m3.items[0].requires = "Ultimate"),
        error: "items/m3.yaml: items.0.requires",
      },
      {
        name: "a POI with an unknown edition",
        edit: (r: FixtureRaw) => (r.pois.pois[0].requires = "deluxe"),
        error: "pois.yaml: pois.0.requires",
      },
      {
        name: "a main mission",
        edit: (r: FixtureRaw) => (r.missions.missions[0].requires = "ultimate"),
        error: "missions.yaml",
      },
      {
        name: "a trophy",
        edit: (r: FixtureRaw) => (r.trophies.trophies[0].requires = "ultimate"),
        error: "trophies.yaml",
      },
      {
        name: "a collectible set",
        edit: (r: FixtureRaw) => (r.collectibles.sets[0].requires = "ultimate"),
        error: "collectibles.yaml",
      },
    ])("is rejected on $name", ({ edit, error }) => {
      const raw = fixtureRaw();
      edit(raw);
      expect(() => parseCurated(raw)).toThrow(error);
    });
  });

  describe("title words (ADR 0002, amended 2026-12-20)", () => {
    // m1 is missions.0 ("Mission m1"); optional o1 is missions.8 ("Optional o1").
    it("is kept on a main and an optional mission, and absent elsewhere", () => {
      const raw = fixtureRaw();
      raw.missions.missions[0].title_words = ["Mission"];
      raw.missions.missions[8].title_words = ["Optional"];
      const data = parseCurated(raw);
      expect(data.missions[0].titleWords).toEqual(["Mission"]);
      expect(data.missions[1]).not.toHaveProperty("titleWords");
      expect(
        data.optionalMissions.find((o) => o.slug === "o1")?.titleWords,
      ).toEqual(["Optional"]);
      expect(
        data.optionalMissions.find((o) => o.slug === "o2"),
      ).not.toHaveProperty("titleWords");
    });

    it("accepts a phrase of the title and is read as whole words, however it is written", () => {
      const raw = fixtureRaw();
      raw.missions.missions[0].title = "The Big Crosstown Job";
      raw.missions.missions[0].title_words = ["crosstown", "BIG  crosstown!"];
      expect(() => parseCurated(raw)).not.toThrow();
    });

    it.each([
      [
        "an empty list",
        [] as string[],
        "missions.yaml: missions.0.title_words",
      ],
      ["a blank word", [" "], "missions.yaml: missions.0.title_words"],
      [
        "a word with no letter or digit",
        ["Crosstown", "?!"],
        'missions.yaml: mission "m1" has title word "?!" with no letters or digits',
      ],
      [
        "a word that is not in the title",
        ["Harbour"],
        'missions.yaml: mission "m1" has title word "Harbour" which is not in its title',
      ],
      [
        "part of a word of the title",
        ["Cross"],
        'missions.yaml: mission "m1" has title word "Cross" which is not in its title',
      ],
      [
        "the whole title",
        ["the BIG crosstown job."],
        'missions.yaml: mission "m1" has title word "the BIG crosstown job." equal to its whole title',
      ],
      [
        "a repeated word",
        ["Crosstown", "CROSSTOWN"],
        'missions.yaml: mission "m1" has title word "CROSSTOWN" more than once',
      ],
    ])("rejects %s on a main mission", (_name, words, error) => {
      const raw = fixtureRaw();
      raw.missions.missions[0].title = "The Big Crosstown Job";
      raw.missions.missions[0].title_words = words;
      expect(() => parseCurated(raw)).toThrow(error);
    });

    it("rejects a word that is not in an optional mission's title", () => {
      const raw = fixtureRaw();
      raw.missions.missions[8].title_words = ["Harbour"];
      expect(() => parseCurated(raw)).toThrow(
        'missions.yaml: optional mission "o1" has title word "Harbour" which is not in its title',
      );
    });

    it("is rejected on an entry that is not a mission", () => {
      const raw = fixtureRaw();
      raw.itemFiles.m3.items[0].title_words = ["Item"];
      expect(() => parseCurated(raw)).toThrow(
        'items/m3.yaml: items.0: Unrecognized key: "title_words"',
      );
    });
  });

  describe("aliases (ADR 0020)", () => {
    // Item a is items/m3.yaml index 0, optional o1 is missions.8 and POI p1 is
    // pois.0.
    it("is kept on an item, an optional mission and a POI, and absent elsewhere", () => {
      const raw = fixtureRaw();
      raw.itemFiles.m3.items[0].aliases = ["The Bike", "Two Wheels"];
      raw.missions.missions[8].aliases = ["The Wedding"];
      raw.pois.pois[0].aliases = ["Iron Palace"];
      const data = parseCurated(raw);
      expect(data.items.find((i) => i.id === "a")?.aliases).toEqual([
        "The Bike",
        "Two Wheels",
      ]);
      expect(data.items.find((i) => i.id === "b")).not.toHaveProperty(
        "aliases",
      );
      expect(
        data.optionalMissions.find((o) => o.slug === "o1")?.aliases,
      ).toEqual(["The Wedding"]);
      expect(
        data.optionalMissions.find((o) => o.slug === "o2"),
      ).not.toHaveProperty("aliases");
      expect(data.pois.find((p) => p.id === "p1")?.aliases).toEqual([
        "Iron Palace",
      ]);
      expect(data.pois.find((p) => p.id === "p2")).not.toHaveProperty(
        "aliases",
      );
    });

    // Main missions take aliases from the 2026-12-04 amendment: m1 is
    // missions.0, m2 missions.1.
    it("is kept on a main mission, and absent on one without", () => {
      const raw = fixtureRaw();
      raw.missions.missions[0].aliases = ["Opener", "First Job"];
      const data = parseCurated(raw);
      expect(data.missions[0].aliases).toEqual(["Opener", "First Job"]);
      expect(data.missions[1]).not.toHaveProperty("aliases");
    });

    it.each([
      ["an empty list", [] as string[], "missions.yaml: missions.0.aliases"],
      ["a blank alias", [" "], "missions.yaml: missions.0.aliases"],
      [
        "an alias with no letter or digit",
        ["Fine", "?! -"],
        'missions.yaml: mission "m1" has alias "?! -" with no letters or digits',
      ],
      [
        "a repeated alias",
        ["Dunk's Spot", "DUNKS  spot!"],
        'missions.yaml: mission "m1" has alias "DUNKS  spot!" more than once',
      ],
      [
        "its own title",
        ["MISSION m1."],
        'missions.yaml: mission "m1" has alias "MISSION m1." equal to its own title',
      ],
      [
        "another main mission's title",
        ["mission M2"],
        'missions.yaml: mission "m1" has alias "mission M2" already used by mission "m2"',
      ],
    ])("rejects %s on a main mission", (_name, aliases, error) => {
      const raw = fixtureRaw();
      raw.missions.missions[0].aliases = aliases;
      expect(() => parseCurated(raw)).toThrow(error);
    });

    it("rejects an alias another main mission already has, however it is written", () => {
      const raw = fixtureRaw();
      raw.missions.missions[0].aliases = ["Find the Package"];
      raw.missions.missions[1].aliases = ["find  THE package!"];
      expect(() => parseCurated(raw)).toThrow(
        'missions.yaml: mission "m2" has alias "find  THE package!" already used by mission "m1"',
      );
    });

    it("allows a main mission's alias that an item, optional mission or area also has", () => {
      const raw = fixtureRaw();
      raw.missions.missions[0].aliases = ["the laptop"];
      raw.itemFiles.m3.items[0].aliases = ["the laptop"];
      raw.missions.missions[8].aliases = ["the laptop"];
      raw.areas.areas[0].aliases = ["the laptop"];
      expect(() => parseCurated(raw)).not.toThrow();
    });

    // Every other schema is strict, so the field is an unknown key there.
    it.each([
      {
        name: "a trophy",
        edit: (r: FixtureRaw) => (r.trophies.trophies[0].aliases = ["x"]),
        error: 'trophies.yaml: trophies.0: Unrecognized key: "aliases"',
      },
      {
        name: "a collectible set",
        edit: (r: FixtureRaw) => (r.collectibles.sets[0].aliases = ["x"]),
        error: 'collectibles.yaml: sets.0: Unrecognized key: "aliases"',
      },
      {
        name: "a training challenge",
        edit: (r: FixtureRaw) => (r.training.challenges[0].aliases = ["x"]),
        error: 'training.yaml: challenges.0: Unrecognized key: "aliases"',
      },
    ])("is rejected on $name", ({ edit, error }) => {
      const raw = fixtureRaw();
      edit(raw);
      expect(() => parseCurated(raw)).toThrow(error);
    });

    const entries = [
      {
        name: "an item",
        set: (r: FixtureRaw, aliases: string[]) =>
          (r.itemFiles.m3.items[0].aliases = aliases),
        where: 'items/m3.yaml: item "a"',
        path: "items/m3.yaml: items.0.aliases",
        own: "Item a",
        title: "title",
      },
      {
        name: "an optional mission",
        set: (r: FixtureRaw, aliases: string[]) =>
          (r.missions.missions[8].aliases = aliases),
        where: 'missions.yaml: optional mission "o1"',
        path: "missions.yaml: missions.8.aliases",
        own: "Optional o1",
        title: "title",
      },
      {
        name: "a POI",
        set: (r: FixtureRaw, aliases: string[]) =>
          (r.pois.pois[0].aliases = aliases),
        where: 'pois.yaml: poi "p1"',
        path: "pois.yaml: pois.0.aliases",
        own: "Place p1",
        title: "name",
      },
    ];

    it.each(entries)("rejects an empty list on $name", ({ set, path }) => {
      const raw = fixtureRaw();
      set(raw, []);
      expect(() => parseCurated(raw)).toThrow(path);
    });

    it.each(entries)("rejects a blank alias on $name", ({ set, path }) => {
      const raw = fixtureRaw();
      set(raw, [" "]);
      expect(() => parseCurated(raw)).toThrow(path);
    });

    it.each(entries)(
      "rejects an alias with no letter or digit on $name",
      ({ set, where }) => {
        const raw = fixtureRaw();
        set(raw, ["Fine", "?! -"]);
        expect(() => parseCurated(raw)).toThrow(
          `${where} has alias "?! -" with no letters or digits`,
        );
      },
    );

    it.each(entries)(
      "rejects a repeated alias on $name, however it is written",
      ({ set, where }) => {
        const raw = fixtureRaw();
        set(raw, ["Dunk's Spot", "DUNKS  spot!"]);
        expect(() => parseCurated(raw)).toThrow(
          `${where} has alias "DUNKS  spot!" more than once`,
        );
      },
    );

    it.each(entries)(
      "rejects an alias equal to the entry's own $title on $name",
      ({ set, where, own, title }) => {
        const raw = fixtureRaw();
        set(raw, [own.toUpperCase() + "."]);
        expect(() => parseCurated(raw)).toThrow(
          `${where} has alias "${own.toUpperCase()}." equal to its own ${title}`,
        );
      },
    );

    it("keeps an accented alias, since search folds accents", () => {
      const raw = fixtureRaw();
      raw.itemFiles.m3.items[0].aliases = ["É"];
      expect(() => parseCurated(raw)).not.toThrow();
    });

    it("allows the same alias on two entries and on an entry and an area", () => {
      const raw = fixtureRaw();
      raw.itemFiles.m3.items[0].aliases = ["the laptop"];
      raw.itemFiles.m3.items[1].aliases = ["The Laptop"];
      raw.missions.missions[8].aliases = ["the laptop"];
      raw.pois.pois[0].aliases = ["the laptop"];
      raw.areas.areas[0].aliases = ["the laptop"];
      expect(() => parseCurated(raw)).not.toThrow();
    });
  });

  describe("trophies", () => {
    it("keeps trophies in file order, without evidence", () => {
      const raw = fixtureRaw();
      raw.trophies.trophies[1].evidence = { basis: "best-guess", note: "Why." };
      const { trophies } = parseCurated(raw);
      expect(trophies.map((t) => t.id)).toEqual(["tr1", "tr2", "tr3", "tr4"]);
      expect(trophies[1]).toMatchObject({
        name: "Trophy tr2",
        grade: "Bronze",
        kind: "side",
        visible_after_mission: "m3",
        links: ["a", "o3"],
      });
      expect(JSON.stringify(trophies)).not.toContain('"evidence"');
    });

    const invalid: {
      name: string;
      edit: (raw: FixtureRaw) => void;
      error: string;
    }[] = [
      {
        name: "a trophy without visible_after_mission",
        edit: (r) => delete r.trophies.trophies[0].visible_after_mission,
        error: "trophies.yaml: trophies.0.visible_after_mission",
      },
      {
        name: "a trophy with an unknown visible_after_mission",
        edit: (r) => (r.trophies.trophies[0].visible_after_mission = "nope"),
        error: 'trophy "tr1" has unknown visible_after_mission "nope"',
      },
      {
        name: "a trophy visible after an optional mission",
        edit: (r) => (r.trophies.trophies[0].visible_after_mission = "o1"),
        error: 'trophy "tr1" has unknown visible_after_mission "o1"',
      },
      {
        name: "a trophy without a source",
        edit: (r) => (r.trophies.trophies[0].sources = []),
        error: "trophies.yaml: trophies.0.sources",
      },
      {
        name: "a trophy with a non-https source",
        edit: (r) => {
          r.trophies.trophies[0].sources = [
            { url: "http://example.com", title: "t", accessed: "2026-11-29" },
          ];
        },
        error: "trophies.yaml: trophies.0.sources.0.url",
      },
      {
        name: "a trophy without a links field",
        edit: (r) => delete r.trophies.trophies[0].links,
        error: "trophies.yaml: trophies.0.links",
      },
      {
        name: "an unknown grade",
        edit: (r) => (r.trophies.trophies[0].grade = "Mythic"),
        error: "trophies.yaml: trophies.0.grade",
      },
      {
        name: "an unknown kind",
        edit: (r) => (r.trophies.trophies[0].kind = "online"),
        error: "trophies.yaml: trophies.0.kind",
      },
      {
        name: "a blank requirement",
        edit: (r) => (r.trophies.trophies[0].requirement = "  "),
        error: "trophies.yaml: trophies.0.requirement",
      },
      {
        name: "an id that is not a slug",
        edit: (r) => (r.trophies.trophies[0].id = "Trophy One"),
        error: "trophies.yaml: trophies.0.id",
      },
      {
        name: "an unknown field (no cutoffs: strict)",
        edit: (r) => (r.trophies.trophies[0].lost_at_mission = "m4"),
        error: "trophies.yaml",
      },
      {
        name: "an unknown evidence basis",
        edit: (r) => (r.trophies.trophies[0].evidence = { basis: "unknown" }),
        error: "trophies.yaml: trophies.0.evidence.basis",
      },
      {
        name: "a link to an unknown id",
        edit: (r) => (r.trophies.trophies[1].links = ["a", "nope"]),
        error: 'trophy "tr2" has unknown link "nope"',
      },
      {
        name: "a link to a main mission",
        edit: (r) => (r.trophies.trophies[1].links = ["m2"]),
        error: 'trophy "tr2" has link "m2" which is a main mission',
      },
      {
        name: "a link listed twice",
        edit: (r) => (r.trophies.trophies[1].links = ["a", "a"]),
        error: 'trophy "tr2" lists link "a" twice',
      },
      {
        name: "two trophies with one id",
        edit: (r) => (r.trophies.trophies[1].id = "tr1"),
        error: 'trophies.yaml: duplicate trophy id "tr1"',
      },
      {
        name: "a trophy id that is an item id",
        edit: (r) => (r.trophies.trophies[0].id = "a"),
        error: 'trophies.yaml: trophy id "a" is also an item id',
      },
      {
        name: "a trophy id that is an optional mission slug",
        edit: (r) => (r.trophies.trophies[0].id = "o3"),
        error: 'trophies.yaml: trophy id "o3" is also a mission slug',
      },
      {
        name: "a trophy id that is a main mission slug",
        edit: (r) => (r.trophies.trophies[0].id = "m4"),
        error: 'trophies.yaml: trophy id "m4" is also a mission slug',
      },
      {
        name: "a trophy id that is a challenge id",
        edit: (r) => (r.trophies.trophies[0].id = "ch1"),
        error: 'trophies.yaml: trophy id "ch1" is also a challenge id',
      },
      {
        name: "a chapter trophy visible before its chapter's first mission",
        edit: (r) => (r.trophies.trophies[2].visible_after_mission = "m4"),
        error:
          'trophy "tr3" is named after chapter "second-chapter" but becomes visible before its first mission "m5"',
      },
      {
        name: "a chapter trophy whose name matches ignoring case and punctuation",
        edit: (r) => {
          r.trophies.trophies[2].name = "SECOND chapter!";
          r.trophies.trophies[2].visible_after_mission = "m2";
        },
        error: 'trophy "tr3" is named after chapter "second-chapter"',
      },
    ];

    it.each(invalid)("rejects $name", ({ edit, error }) => {
      const raw = fixtureRaw();
      edit(raw);
      const run = () => parseCurated(raw);
      expect(run).toThrow(CuratedValidationError);
      expect(run).toThrow(error);
    });

    it("rejects a file missing its trophies list", () => {
      const raw = fixtureRaw();
      delete (raw.trophies as Partial<FixtureRaw["trophies"]>).trophies;
      expect(() => parseCurated(raw)).toThrow("trophies.yaml: trophies");
    });

    it.each([
      {
        name: "a chapter trophy at its chapter's first mission",
        edit: (r: FixtureRaw) =>
          (r.trophies.trophies[2].visible_after_mission = "m5"),
      },
      {
        name: "a chapter trophy later in the chapter",
        edit: (r: FixtureRaw) =>
          (r.trophies.trophies[2].visible_after_mission = "m8"),
      },
      {
        name: "the first chapter's trophy awarded after its first mission",
        edit: (r: FixtureRaw) => {
          r.trophies.trophies[0].name = "First Chapter";
          r.trophies.trophies[0].visible_after_mission = "m2";
        },
      },
      {
        name: "no trophies",
        edit: (r: FixtureRaw) => {
          r.trophies.trophies = [];
          for (const set of r.collectibles.sets) {
            delete set.trophy;
            delete set.trophy_target;
          }
        },
      },
    ])("accepts $name", ({ edit }) => {
      const raw = fixtureRaw();
      edit(raw);
      expect(() => parseCurated(raw)).not.toThrow();
    });
  });

  describe("collectibles", () => {
    it("keeps sets in file order, without evidence", () => {
      const { collectibles } = parseCurated(fixtureRaw());
      expect(collectibles.map((s) => s.id)).toEqual([
        "s1",
        "s2",
        "s3",
        "s4",
        "s5",
        "s6",
      ]);
      expect(collectibles[0]).toMatchObject({
        name: "Set s1",
        group: "collections",
        total: 20,
        completion_target: 15,
        trophy: "tr1",
        trophy_target: 5,
        visible_after_mission: "m1",
      });
      expect(collectibles[3]).toMatchObject({ area: "r2" });
      expect(JSON.stringify(collectibles)).not.toContain('"evidence"');
    });

    it("exports the groups in the screen's section order", () => {
      expect(COLLECTIBLE_GROUPS).toEqual([
        "collections",
        "exploration",
        "activities",
        "discovery",
      ]);
    });

    const invalid: {
      name: string;
      edit: (raw: FixtureRaw) => void;
      error: string;
    }[] = [
      {
        name: "a set without visible_after_mission",
        edit: (r) => delete r.collectibles.sets[0].visible_after_mission,
        error: "collectibles.yaml: sets.0.visible_after_mission",
      },
      {
        name: "a set with an unknown visible_after_mission",
        edit: (r) => (r.collectibles.sets[0].visible_after_mission = "nope"),
        error: 'set "s1" has unknown visible_after_mission "nope"',
      },
      {
        name: "a set visible after an optional mission",
        edit: (r) => (r.collectibles.sets[0].visible_after_mission = "o1"),
        error: 'set "s1" has unknown visible_after_mission "o1"',
      },
      {
        name: "a set without a source",
        edit: (r) => (r.collectibles.sets[0].sources = []),
        error: "collectibles.yaml: sets.0.sources",
      },
      {
        name: "a set with a non-https source",
        edit: (r) => {
          r.collectibles.sets[0].sources = [
            { url: "http://example.com", title: "t", accessed: "2026-11-29" },
          ];
        },
        error: "collectibles.yaml: sets.0.sources.0.url",
      },
      {
        name: "an unknown group",
        edit: (r) => (r.collectibles.sets[0].group = "social"),
        error: "collectibles.yaml: sets.0.group",
      },
      {
        name: "an id that is not a slug",
        edit: (r) => (r.collectibles.sets[0].id = "Set One"),
        error: "collectibles.yaml: sets.0.id",
      },
      {
        name: "a blank name",
        edit: (r) => (r.collectibles.sets[0].name = "  "),
        error: "collectibles.yaml: sets.0.name",
      },
      {
        name: "a zero total",
        edit: (r) => (r.collectibles.sets[1].total = 0),
        error: "collectibles.yaml: sets.1.total",
      },
      {
        name: "a fractional total",
        edit: (r) => (r.collectibles.sets[1].total = 10.5),
        error: "collectibles.yaml: sets.1.total",
      },
      {
        name: "an unknown field (strict)",
        edit: (r) => (r.collectibles.sets[0].lost_at_mission = "m4"),
        error: "collectibles.yaml",
      },
      {
        name: "an unknown evidence basis",
        edit: (r) => (r.collectibles.sets[0].evidence = { basis: "unknown" }),
        error: "collectibles.yaml: sets.0.evidence.basis",
      },
      {
        name: "two sets with one id",
        edit: (r) => (r.collectibles.sets[1].id = "s1"),
        error: 'collectibles.yaml: duplicate set id "s1"',
      },
      {
        name: "a set id that is an item id",
        edit: (r) => (r.collectibles.sets[0].id = "a"),
        error: 'collectibles.yaml: set id "a" is also an item id',
      },
      {
        name: "a set id that is a main mission slug",
        edit: (r) => (r.collectibles.sets[0].id = "m4"),
        error: 'collectibles.yaml: set id "m4" is also a mission slug',
      },
      {
        name: "a set id that is an optional mission slug",
        edit: (r) => (r.collectibles.sets[0].id = "o3"),
        error: 'collectibles.yaml: set id "o3" is also a mission slug',
      },
      {
        name: "a set id that is a challenge id",
        edit: (r) => (r.collectibles.sets[0].id = "ch1"),
        error: 'collectibles.yaml: set id "ch1" is also a challenge id',
      },
      {
        name: "a set id that is a trophy id",
        edit: (r) => (r.collectibles.sets[0].id = "tr2"),
        error: 'collectibles.yaml: set id "tr2" is also a trophy id',
      },
      {
        name: "an unknown area",
        edit: (r) => (r.collectibles.sets[1].area = "nowhere"),
        error: 'set "s2" has unknown area "nowhere"',
      },
      {
        name: "an area that becomes visible after the set",
        // s4 shows at m5; d1 shows at m6.
        edit: (r) => (r.collectibles.sets[3].area = "d1"),
        error:
          'set "s4" has area "d1" which becomes visible after the set (area visible_after_mission > set visible_after_mission)',
      },
      {
        name: "a trophy without a target",
        edit: (r) => delete r.collectibles.sets[0].trophy_target,
        error: 'set "s1" has a trophy but no trophy_target',
      },
      {
        name: "a target without a trophy",
        edit: (r) => delete r.collectibles.sets[0].trophy,
        error: 'set "s1" has a trophy_target but no trophy',
      },
      {
        name: "an unknown trophy",
        edit: (r) => (r.collectibles.sets[0].trophy = "nope"),
        error: 'set "s1" has unknown trophy "nope"',
      },
      {
        name: "a trophy_target above the total",
        edit: (r) => (r.collectibles.sets[0].trophy_target = 21),
        error: 'set "s1" has trophy_target 21 above its total 20',
      },
      {
        name: "a zero trophy_target",
        edit: (r) => (r.collectibles.sets[0].trophy_target = 0),
        error: "collectibles.yaml: sets.0.trophy_target",
      },
      {
        name: "a completion_target equal to the total",
        edit: (r) => (r.collectibles.sets[0].completion_target = 20),
        error:
          'set "s1" has completion_target 20 which is not below its total 20',
      },
      {
        name: "a completion_target above the total",
        edit: (r) => (r.collectibles.sets[0].completion_target = 25),
        error:
          'set "s1" has completion_target 25 which is not below its total 20',
      },
      {
        name: "a zero completion_target",
        edit: (r) => (r.collectibles.sets[0].completion_target = 0),
        error: "collectibles.yaml: sets.0.completion_target",
      },
    ];

    it.each(invalid)("rejects $name", ({ edit, error }) => {
      const raw = fixtureRaw();
      edit(raw);
      const run = () => parseCurated(raw);
      expect(run).toThrow(CuratedValidationError);
      expect(run).toThrow(error);
    });

    it("rejects a file missing its sets list", () => {
      const raw = fixtureRaw();
      delete (raw.collectibles as Partial<FixtureRaw["collectibles"]>).sets;
      expect(() => parseCurated(raw)).toThrow("collectibles.yaml: sets");
    });

    it.each([
      {
        name: "a trophy_target equal to the total",
        edit: (r: FixtureRaw) => (r.collectibles.sets[0].trophy_target = 20),
      },
      {
        name: "a completion_target one below the total",
        edit: (r: FixtureRaw) =>
          (r.collectibles.sets[0].completion_target = 19),
      },
      {
        name: "a completion_target of 1",
        edit: (r: FixtureRaw) => (r.collectibles.sets[0].completion_target = 1),
      },
      {
        name: "a trophy_target above the completion_target",
        edit: (r: FixtureRaw) => (r.collectibles.sets[0].trophy_target = 18),
      },
      {
        name: "a set whose trophy shows later than the set",
        edit: (r: FixtureRaw) => (r.collectibles.sets[2].trophy = "tr4"),
      },
      {
        name: "an area that shows at the set's own mission",
        edit: (r: FixtureRaw) => (r.collectibles.sets[5].area = "r2"),
      },
      {
        name: "no sets",
        edit: (r: FixtureRaw) => (r.collectibles.sets = []),
      },
    ])("accepts $name", ({ edit }) => {
      const raw = fixtureRaw();
      edit(raw);
      expect(() => parseCurated(raw)).not.toThrow();
    });
  });

  describe("collectible spots (ADR 0023)", () => {
    // addSpots: sp1 (m1, total 4) lists sp1-01 (m1, r1), sp1-02 (m3, r1),
    // sp1-03 (m5, r2) and sp1-04 (m6, d1); sp2 (m2, total 6) lists two spots;
    // sp3 (m5, total 2) lists two. Areas: r1 m1, r2 m5, d1 m6.
    const withSpots = () => addSpots(fixtureRaw());
    type RawSet = { id: string; spots: Obj[] };
    const setOf = (raw: FixtureRaw, id: string) =>
      raw.collectibles.sets.find((s) => s.id === id) as unknown as RawSet;

    it("parses spots onto their set, with the evidence note stripped", () => {
      const { collectibles } = parseCurated(withSpots());
      const sp1 = collectibles.find((s) => s.id === "sp1")!;
      expect(
        sp1.spots?.map((p) => [p.id, p.area, p.visible_after_mission]),
      ).toEqual([
        ["sp1-01", "r1", "m1"],
        ["sp1-02", "r1", "m3"],
        ["sp1-03", "r2", "m5"],
        ["sp1-04", "d1", "m6"],
      ]);
      expect(sp1.spots?.[0]).toMatchObject({
        location: "Behind the old cannery, beneath a pier crane.",
        sources: [{ url: "https://example.com/guide" }],
      });
      expect(JSON.stringify(collectibles)).not.toContain('"evidence"');
      expect(collectibles.find((s) => s.id === "s1")).not.toHaveProperty(
        "spots",
      );
    });

    it("accepts a spot at the same mission as its set, and a set listing exactly its total", () => {
      const raw = withSpots();
      setOf(raw, "sp1").spots[0].visible_after_mission = "m1";
      expect(() => parseCurated(raw)).not.toThrow();
      const exact = withSpots();
      setOf(exact, "sp2").spots.push(
        ...setOf(exact, "sp1").spots.map((p, i) => ({
          ...p,
          id: `sp2-x${i}`,
          visible_after_mission: "m6",
        })),
      );
      // 2 + 4 spots in a set of 6.
      expect(() => parseCurated(exact)).not.toThrow();
    });

    const invalid: {
      name: string;
      edit: (raw: FixtureRaw) => void;
      error: string;
    }[] = [
      {
        name: "a spot visible before its set",
        edit: (r) => (setOf(r, "sp3").spots[0].visible_after_mission = "m4"),
        error:
          'collectibles.yaml: set "sp3" spot "sp3-01" becomes visible before its set (spot visible_after_mission < set visible_after_mission)',
      },
      {
        name: "a spot whose area shows after the spot",
        edit: (r) => (setOf(r, "sp1").spots[0].area = "r2"),
        error:
          'collectibles.yaml: set "sp1" spot "sp1-01" has area "r2" which becomes visible after the spot (area visible_after_mission > spot visible_after_mission)',
      },
      {
        name: "a spot in an unknown area",
        edit: (r) => (setOf(r, "sp1").spots[0].area = "nowhere"),
        error:
          'collectibles.yaml: set "sp1" spot "sp1-01" has unknown area "nowhere"',
      },
      {
        name: "a spot with an unknown visible_after_mission",
        edit: (r) => (setOf(r, "sp1").spots[0].visible_after_mission = "nope"),
        error:
          'collectibles.yaml: set "sp1" spot "sp1-01" has unknown visible_after_mission "nope"',
      },
      {
        name: "a spot gated to an optional mission",
        edit: (r) => (setOf(r, "sp1").spots[0].visible_after_mission = "o1"),
        error:
          'collectibles.yaml: set "sp1" spot "sp1-01" has unknown visible_after_mission "o1"',
      },
      {
        name: "more spots than the set's total",
        edit: (r) =>
          setOf(r, "sp3").spots.push({
            ...setOf(r, "sp3").spots[0],
            id: "sp3-03",
          }),
        error:
          'collectibles.yaml: set "sp3" lists 3 spots, more than its total 2',
      },
      {
        name: "a spot id used twice in a set",
        edit: (r) => (setOf(r, "sp1").spots[1].id = "sp1-01"),
        error: 'collectibles.yaml: duplicate spot id "sp1-01"',
      },
      {
        name: "a spot id used in two sets",
        edit: (r) => (setOf(r, "sp2").spots[0].id = "sp1-01"),
        error: 'collectibles.yaml: duplicate spot id "sp1-01"',
      },
      {
        name: "a spot id that is an item id",
        edit: (r) => (setOf(r, "sp1").spots[0].id = "a"),
        error: 'collectibles.yaml: spot id "a" is also an item id',
      },
      {
        name: "a spot id that is a mission slug",
        edit: (r) => (setOf(r, "sp1").spots[0].id = "m4"),
        error: 'collectibles.yaml: spot id "m4" is also a mission slug',
      },
      {
        name: "a spot id that is an optional mission slug",
        edit: (r) => (setOf(r, "sp1").spots[0].id = "o3"),
        error: 'collectibles.yaml: spot id "o3" is also a mission slug',
      },
      {
        name: "a spot id that is a challenge id",
        edit: (r) => (setOf(r, "sp1").spots[0].id = "ch1"),
        error: 'collectibles.yaml: spot id "ch1" is also a challenge id',
      },
      {
        name: "a spot id that is a trophy id",
        edit: (r) => (setOf(r, "sp1").spots[0].id = "tr2"),
        error: 'collectibles.yaml: spot id "tr2" is also a trophy id',
      },
      {
        name: "a spot id that is a set id",
        edit: (r) => (setOf(r, "sp1").spots[0].id = "s1"),
        error: 'collectibles.yaml: spot id "s1" is also a set id',
      },
      {
        name: "a spot id that is a POI id",
        edit: (r) => (setOf(r, "sp1").spots[0].id = "p1"),
        error: 'collectibles.yaml: spot id "p1" is also a poi id',
      },
      {
        name: "a romance id that is a spot id",
        edit: (r) => (r.romance.raises[0].id = "sp1-01"),
        error: 'romance.yaml: id "sp1-01" is also a spot id',
      },
      {
        name: "a criminal profile id that is a spot id",
        edit: (r) => (r.criminalProfile.tiers[0].id = "sp1-01"),
        error: 'criminal-profile.yaml: id "sp1-01" is also a spot id',
      },
      {
        name: "a spot location of 21 words",
        edit: (r) =>
          (setOf(r, "sp1").spots[0].location = Array(21)
            .fill("word")
            .join(" ")),
        error:
          'collectibles.yaml: set "sp1" spot "sp1-01" has a location of 21 words (at most 20)',
      },
      {
        name: "a blank location",
        edit: (r) => (setOf(r, "sp1").spots[0].location = "  "),
        error: "collectibles.yaml: sets.6.spots.0.location",
      },
      {
        name: "a spot without a location",
        edit: (r) => delete setOf(r, "sp1").spots[0].location,
        error: "collectibles.yaml: sets.6.spots.0.location",
      },
      {
        name: "a spot without an area",
        edit: (r) => delete setOf(r, "sp1").spots[0].area,
        error: "collectibles.yaml: sets.6.spots.0.area",
      },
      {
        name: "a spot without visible_after_mission",
        edit: (r) => delete setOf(r, "sp1").spots[0].visible_after_mission,
        error: "collectibles.yaml: sets.6.spots.0.visible_after_mission",
      },
      {
        name: "a spot without a source",
        edit: (r) => (setOf(r, "sp1").spots[0].sources = []),
        error: "collectibles.yaml: sets.6.spots.0.sources",
      },
      {
        name: "a spot source over http",
        edit: (r) =>
          (setOf(r, "sp1").spots[0].sources = [
            { url: "http://example.com", title: "x", accessed: "2026-11-25" },
          ]),
        error: "collectibles.yaml: sets.6.spots.0.sources.0.url",
      },
      {
        name: "an unknown spot field (a position is not added yet)",
        edit: (r) => (setOf(r, "sp1").spots[0].x = 10),
        error: 'collectibles.yaml: sets.6.spots.0: Unrecognized key: "x"',
      },
      {
        name: "an invalid spot evidence basis",
        edit: (r) => (setOf(r, "sp1").spots[0].evidence = { basis: "unknown" }),
        error: "collectibles.yaml: sets.6.spots.0.evidence.basis",
      },
    ];

    it.each(invalid)("rejects $name", ({ edit, error }) => {
      const raw = withSpots();
      edit(raw);
      const run = () => parseCurated(raw);
      expect(run).toThrow(CuratedValidationError);
      expect(run).toThrow(error);
    });

    it("accepts a location of exactly 20 words and a spot with no evidence", () => {
      const raw = withSpots();
      setOf(raw, "sp1").spots[0].location = Array(20).fill("word").join(" ");
      delete setOf(raw, "sp1").spots[1].evidence;
      expect(() => parseCurated(raw)).not.toThrow();
    });
  });

  describe("spot sections, counts and related collections (ADR 0023 amendment)", () => {
    // addSections: sec1 (counts sections, total 3) lists five spots in the
    // three sections "Harbour Quay Zone", "Foghorn Reach" and "Zephyr Hollow
    // Annex"; item a relates to sec1 and sp3, optional o1 to sp1, s2 and sp3.
    type RawSet = {
      id: string;
      total: number;
      spots: Obj[];
      counts?: string;
      unit?: string;
    };
    const setOf = (raw: FixtureRaw, id: string) =>
      raw.collectibles.sets.find((s) => s.id === id) as unknown as RawSet;
    // Renames a whole section, so the set keeps its three.
    const renameSection = (raw: FixtureRaw, from: string, to: string) => {
      for (const spot of setOf(raw, "sec1").spots) {
        if (spot.section === from) spot.section = to;
      }
    };
    const itemA = (raw: FixtureRaw) => raw.itemFiles.m3.items[0];
    const mainMission = (raw: FixtureRaw) => raw.missions.missions[0];
    const optional = (raw: FixtureRaw) =>
      raw.missions.missions.find((m) => m.slug === "o1")!;

    it("keeps section and counts, and the related collections, on the parsed data", () => {
      const data = parseCurated(addSections(fixtureRaw()));
      const sec1 = data.collectibles.find((s) => s.id === "sec1")!;
      expect(sec1.counts).toBe("sections");
      expect(sec1.spots?.map((p) => p.section)).toEqual([
        "Harbour Quay Zone",
        "Foghorn Reach",
        "Harbour Quay Zone",
        "Foghorn Reach",
        "Zephyr Hollow Annex",
      ]);
      expect(data.items.find((i) => i.id === "a")?.collections).toEqual([
        "sec1",
        "sp3",
      ]);
      expect(
        data.optionalMissions.find((o) => o.slug === "o1")?.collections,
      ).toEqual(["sp1", "s2", "sp3"]);
      expect(data.items.find((i) => i.id === "b")).not.toHaveProperty(
        "collections",
      );
      expect(
        data.optionalMissions.find((o) => o.slug === "o2"),
      ).not.toHaveProperty("collections");
      expect(data.collectibles.find((s) => s.id === "sp1")).not.toHaveProperty(
        "counts",
      );
    });

    it("counts a set in sections once it lists exactly total sections, and a set in spots as before", () => {
      const raw = addSections(fixtureRaw());
      expect(
        isSetComplete(
          parseCurated(raw).collectibles.find((s) => s.id === "sec1")!,
        ),
      ).toBe(true);
      // Two sections of a total of three: not complete, although five spots
      // are listed (more than the total).
      setOf(raw, "sec1").spots = setOf(raw, "sec1").spots.slice(0, 4);
      expect(
        isSetComplete(
          parseCurated(raw).collectibles.find((s) => s.id === "sec1")!,
        ),
      ).toBe(false);
    });

    it("accepts more spots than the total while the sections stay within it", () => {
      // sec1 lists 5 spots in a set whose total is 3 (sections); and a set
      // counted in sections may list fewer sections than its total.
      const raw = addSections(fixtureRaw());
      setOf(raw, "sec1").total = 4;
      expect(() => parseCurated(raw)).not.toThrow();
    });

    it("keeps a set's unit on the parsed data, and none where it names none", () => {
      const raw = addSections(fixtureRaw());
      setOf(raw, "sp1").unit = "meditation spots";
      const data = parseCurated(raw);
      expect(data.collectibles.find((s) => s.id === "sp1")?.unit).toBe(
        "meditation spots",
      );
      expect(data.collectibles.find((s) => s.id === "sec1")).not.toHaveProperty(
        "unit",
      );
    });

    it("accepts a section of exactly 6 words", () => {
      const raw = addSections(fixtureRaw());
      renameSection(raw, "Harbour Quay Zone", "one two three four five six");
      expect(() => parseCurated(raw)).not.toThrow();
    });

    const invalid: {
      name: string;
      edit: (raw: FixtureRaw) => void;
      error: string;
    }[] = [
      {
        name: "one spot without a section among spots with one",
        edit: (r) => delete setOf(r, "sec1").spots[1].section,
        error:
          'collectibles.yaml: set "sec1" has spots with and without a section; give every spot one or none',
      },
      {
        name: "one spot with a section among spots with none",
        edit: (r) => (setOf(r, "sp1").spots[0].section = "Lone Label"),
        error:
          'collectibles.yaml: set "sp1" has spots with and without a section; give every spot one or none',
      },
      {
        name: "counts: sections on a set whose spots have no section",
        edit: (r) => (setOf(r, "sp1").counts = "sections"),
        error:
          'collectibles.yaml: set "sp1" counts sections but spot "sp1-01" has no section',
      },
      {
        name: "more sections than the total",
        edit: (r) => (setOf(r, "sec1").total = 2),
        error:
          'collectibles.yaml: set "sec1" lists 3 sections, more than its total 2',
      },
      {
        name: "a section of 7 words",
        edit: (r) =>
          renameSection(
            r,
            "Harbour Quay Zone",
            "one two three four five six seven",
          ),
        error:
          'collectibles.yaml: set "sec1" spot "sec1-01" has a section of 7 words (at most 6)',
      },
      {
        name: "a blank section",
        edit: (r) => (setOf(r, "sec1").spots[0].section = "  "),
        error: "collectibles.yaml: sets.9.spots.0.section",
      },
      {
        name: "an unknown counts value",
        edit: (r) => (setOf(r, "sec1").counts = "areas"),
        error: "collectibles.yaml: sets.9.counts",
      },
      ...[
        ["an empty unit", ""],
        ["a capitalised unit", "Meditations"],
        ["a three-word unit", "quiet little moments"],
        ["a unit with a digit", "18 spots"],
      ].map(([name, unit]) => ({
        name,
        edit: (r: FixtureRaw) => (setOf(r, "sec1").unit = unit),
        error: "collectibles.yaml: sets.9.unit",
      })),
      {
        name: "an item related to an unknown set",
        edit: (r) => (itemA(r).collections = ["sec1", "nowhere"]),
        error: 'items/m3.yaml: item "a" has unknown collection "nowhere"',
      },
      {
        name: "an optional mission related to an unknown set",
        edit: (r) => (optional(r).collections = ["nowhere"]),
        error:
          'missions.yaml: optional mission "o1" has unknown collection "nowhere"',
      },
      {
        name: "an item related to a spot id, which is not a set",
        edit: (r) => (itemA(r).collections = ["sp1-01"]),
        error: 'items/m3.yaml: item "a" has unknown collection "sp1-01"',
      },
      {
        name: "an empty collections list on an item",
        edit: (r) => (itemA(r).collections = []),
        error: "items/m3.yaml: items.0.collections",
      },
      {
        name: "collections on a main mission",
        edit: (r) => (mainMission(r).collections = ["sp1"]),
        error:
          "missions.yaml: missions.0.collections: must not be set on a main mission",
      },
    ];

    it.each(invalid)("rejects $name", ({ edit, error }) => {
      const raw = addSections(fixtureRaw());
      edit(raw);
      const run = () => parseCurated(raw);
      expect(run).toThrow(CuratedValidationError);
      expect(run).toThrow(error);
    });
  });

  describe("trophyCountIssues", () => {
    const list = (grades: Partial<Record<Trophy["grade"], number>>): Trophy[] =>
      Object.entries(grades).flatMap(([grade, n]) =>
        Array.from({ length: n ?? 0 }, (_, i) => ({
          ...parseCurated(fixtureRaw()).trophies[0],
          id: `${grade}-${i}`,
          grade: grade as Trophy["grade"],
        })),
      );

    it("accepts 55 trophies split 1/2/6/46", () => {
      expect(
        trophyCountIssues(
          list({ Platinum: 1, Gold: 2, Silver: 6, Bronze: 46 }),
        ),
      ).toEqual([]);
    });

    it.each([
      {
        name: "a short list",
        grades: { Platinum: 1, Gold: 2, Silver: 6, Bronze: 45 },
        issues: [
          "expected 55 trophies, found 54",
          "expected 46 Bronze, found 45",
        ],
      },
      {
        name: "the right total with a wrong split",
        grades: { Platinum: 1, Gold: 3, Silver: 5, Bronze: 46 },
        issues: ["expected 2 Gold, found 3", "expected 6 Silver, found 5"],
      },
      {
        name: "a missing Platinum",
        grades: { Gold: 2, Silver: 6, Bronze: 47 },
        issues: [
          "expected 1 Platinum, found 0",
          "expected 46 Bronze, found 47",
        ],
      },
    ])("flags $name", ({ grades, issues }) => {
      expect(trophyCountIssues(list(grades))).toEqual(issues);
    });
  });
});
