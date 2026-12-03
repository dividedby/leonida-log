import { describe, expect, it } from "vitest";
import { parseCurated, type Area } from "./curated";
import { fixtureRaw, type FixtureRaw } from "./test-fixtures/curated";
import { areaTextLeaks, namesArea } from "./area-text";

const keys: Area = {
  slug: "keys",
  name: "Leonida Keys",
  kind: "region",
  aliases: ["the Keys"],
  visible_after_mission: "m1",
  sources: [],
};

describe("namesArea", () => {
  it.each([
    ["Leonida Keys", true],
    ["a trip to LEONIDA KEYS!", true],
    ["Down in the Keys, near the dock", true],
    ["the keys.", true],
    ["leonida-keys", true],
    ["Find the monkeys", false],
    ["Pick up keys", false],
    ["Leonida Keyset", false],
    ["Leonida", false],
  ])("%j -> %s", (text, expected) => {
    expect(namesArea(text, keys)).toBe(expected);
  });
});

describe("areaTextLeaks", () => {
  // r1 visible m1, r2 ("Region Two") m5, d1 ("District One") m6, c1 m1
  it("is empty for the fixture", () => {
    expect(areaTextLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  const leaking: {
    name: string;
    edit: (raw: FixtureRaw) => void;
    leak: string;
  }[] = [
    {
      name: "item text before the area is visible",
      edit: (r) => (r.itemFiles.m3.items[0].how_to = "Head to District One."),
      leak: "item a names District One",
    },
    {
      name: "item location through an alias",
      edit: (r) => {
        r.areas.areas[1].aliases = ["Twoland"];
        r.itemFiles.m3.items[1].location = "Out in twoland.";
      },
      leak: "item b names Region Two",
    },
    {
      name: "optional mission note before its anchor",
      edit: (r) => (r.missions.missions[8].note = "Near Region Two."),
      leak: "optional o1 names Region Two",
    },
    {
      name: "optional mission title",
      edit: (r) => (r.missions.missions[10].title = "Trip to District One"),
      leak: "optional o3 names District One",
    },
    {
      name: "main mission title",
      edit: (r) => (r.missions.missions[7].title = "Escape from Region Two"),
      leak: "mission m8 names Region Two",
    },
    {
      name: "chapter name before its first mission",
      edit: (r) => (r.missions.chapters[0].title = "Welcome to Region Two"),
      leak: "chapter first-chapter names Region Two",
    },
    {
      name: "gate lost entry",
      edit: (r) => (r.gates.gates[1].lost = ["The docks at District One"]),
      leak: 'gate m7 lost "The docks at District One" names District One',
    },
    {
      name: "training rule line",
      edit: (r) => (r.training.rules[0].line = "Best near Region Two."),
      leak: "training rule Strength names Region Two",
    },
    {
      name: "POI name",
      edit: (r) => (r.pois.pois[0].name = "Gym in District One"),
      leak: "poi p1 names District One",
    },
    {
      name: "POI fee through an alias",
      edit: (r) => {
        r.areas.areas[1].aliases = ["Twoland"];
        r.pois.pois[0].fee = "$5, Twoland only";
      },
      leak: "poi p1 names Region Two",
    },
    {
      name: "POI description",
      edit: (r) =>
        (r.pois.pois[7].description = "Best seen from District One."),
      leak: "poi lm1 names District One",
    },
    {
      name: "training challenge title",
      edit: (r) => (r.training.challenges[0].title = "Swim Region Two"),
      leak: "training challenge ch1 names Region Two",
    },
    {
      name: "training challenge requirement",
      edit: (r) =>
        (r.training.challenges[0].requirement = "Reach District One by bike."),
      leak: "training challenge ch1 names District One",
    },
    {
      name: "trophy name",
      edit: (r) => (r.trophies.trophies[0].name = "Trophy near Region Two"),
      leak: "trophy tr1 names Region Two",
    },
    {
      name: "trophy requirement",
      edit: (r) =>
        (r.trophies.trophies[1].requirement = "Reach District One by bike."),
      leak: "trophy tr2 names District One",
    },
    {
      name: "collectible set name",
      edit: (r) => (r.collectibles.sets[0].name = "Set near Region Two"),
      leak: "set s1 names Region Two",
    },
  ];

  it.each(leaking)("flags $name", ({ edit, leak }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(areaTextLeaks(parseCurated(raw))).toContain(leak);
  });

  it.each([
    {
      name: "an item visible once the area is",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m7.items[0].how_to = "Head to Region Two."),
    },
    {
      name: "an optional opening at the area's mission",
      edit: (r: FixtureRaw) =>
        (r.missions.missions[11].note = "Near Region Two."),
    },
    {
      name: "a chapter whose first mission shows the area",
      edit: (r: FixtureRaw) =>
        (r.missions.chapters[1].title = "Region Two Rising"),
    },
    {
      name: "a POI visible once the area is",
      edit: (r: FixtureRaw) => (r.pois.pois[1].name = "Gym in Region Two"),
    },
    {
      name: "a training challenge visible once the area is",
      edit: (r: FixtureRaw) =>
        (r.training.challenges[1].requirement = "Reach District One."),
    },
    {
      name: "a trophy visible once the area is",
      edit: (r: FixtureRaw) =>
        (r.trophies.trophies[3].requirement = "Reach District One."),
    },
    {
      name: "a collectible set visible once the area is",
      edit: (r: FixtureRaw) =>
        (r.collectibles.sets[3].name = "Sets of Region Two"),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(areaTextLeaks(parseCurated(raw))).toEqual([]);
  });
});

describe("areaTextLeaks for a district under a county", () => {
  // d1 becomes "Town One", under county c1, visible at m6.
  const townOne = (raw: FixtureRaw) => {
    raw.areas.areas[2].name = "Town One";
    raw.areas.areas[2].parent = "c1";
  };
  const leaks = (edit: (raw: FixtureRaw) => void) => {
    const raw = fixtureRaw();
    townOne(raw);
    edit(raw);
    return areaTextLeaks(parseCurated(raw));
  };

  it("flags an item that names it before it is visible", () => {
    expect(
      leaks((r) => (r.itemFiles.m3.items[0].how_to = "Head to Town One.")),
    ).toContain("item a names Town One");
  });

  it("allows an item visible once it is", () => {
    expect(
      leaks((r) => (r.itemFiles.m7.items[1].how_to = "Head to Town One.")),
    ).toEqual([]);
  });

  it("flags a mission title that names it", () => {
    expect(
      leaks((r) => (r.missions.missions[10].title = "Trip to Town One")),
    ).toContain("optional o3 names Town One");
  });

  it("does not match its name inside a longer word", () => {
    expect(
      leaks(
        (r) =>
          (r.itemFiles.m3.items[0].how_to = "Town Oneself, or Uptown One."),
      ),
    ).toEqual([]);
  });
});

describe("areaTextLeaks on aliases (ADR 0020)", () => {
  // An alias is shown at its entry's gate: an item's and a POI's at their
  // visible_after_mission, an optional mission's at its anchor.
  it.each([
    {
      name: "an item alias naming an area before it is visible",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[0].aliases = ["Trip to District One"]),
      leak: "item a names District One",
    },
    {
      name: "an item alias naming an area's own alias",
      edit: (r: FixtureRaw) => {
        r.areas.areas[1].aliases = ["Twoland"];
        r.itemFiles.m3.items[1].aliases = ["Out in twoland"];
      },
      leak: "item b names Region Two",
    },
    {
      name: "an optional mission alias before its anchor",
      edit: (r: FixtureRaw) =>
        (r.missions.missions[8].aliases = ["Near Region Two"]),
      leak: "optional o1 names Region Two",
    },
    {
      name: "a POI alias before the POI is visible",
      edit: (r: FixtureRaw) => (r.pois.pois[0].aliases = ["Gym in Region Two"]),
      leak: "poi p1 names Region Two",
    },
  ])("flags $name", ({ edit, leak }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(areaTextLeaks(parseCurated(raw))).toContain(leak);
  });

  it.each([
    {
      name: "an item alias once the area is visible",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m7.items[0].aliases = ["Head to Region Two"]),
    },
    {
      name: "an optional alias at the area's mission",
      edit: (r: FixtureRaw) =>
        (r.missions.missions[11].aliases = ["Near Region Two"]),
    },
    {
      name: "a POI alias once the area is visible",
      edit: (r: FixtureRaw) => (r.pois.pois[1].aliases = ["Gym in Region Two"]),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(areaTextLeaks(parseCurated(raw))).toEqual([]);
  });
});
