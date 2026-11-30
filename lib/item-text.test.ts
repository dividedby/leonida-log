import { describe, expect, it } from "vitest";
import { parseCurated } from "./curated";
import { fixtureRaw, type FixtureRaw } from "./test-fixtures/curated";
import { itemTitleLeaks } from "./item-text";

// Items: a (visible m1, order 1), b (m2), c (m3), d (m5), e (m7). Titles are
// "Item a" ... "Item e". o1 opens at order 1, o3 at 2, o4 at 5.
describe("itemTitleLeaks", () => {
  it("is empty for the fixture", () => {
    expect(itemTitleLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  const leaking: {
    name: string;
    edit: (raw: FixtureRaw) => void;
    leak: string;
  }[] = [
    {
      name: "optional mission note before the item is visible",
      edit: (r) => (r.missions.missions[8].note = "Before Item d, do this."),
      leak: "optional o1 names item d",
    },
    {
      name: "optional mission title",
      edit: (r) => (r.missions.missions[10].title = "Trip to Item e"),
      leak: "optional o3 names item e",
    },
    {
      name: "item how_to",
      edit: (r) => (r.itemFiles.m3.items[0].how_to = "Same trick as item e!"),
      leak: "item a names item e",
    },
    {
      name: "item location",
      edit: (r) => (r.itemFiles.m3.items[1].location = "Next to Item d."),
      leak: "item b names item d",
    },
    {
      name: "another item's title",
      edit: (r) => (r.itemFiles.m3.items[0].title = "Item a, then Item e"),
      leak: "item a names item e",
    },
    {
      name: "main mission title",
      edit: (r) => (r.missions.missions[7].title = "Escape with Item b"),
      leak: "mission m8 names item b",
    },
    {
      name: "chapter name before its first mission",
      edit: (r) => (r.missions.chapters[0].title = "Welcome to Item d"),
      leak: "chapter first-chapter names item d",
    },
    {
      name: "gate lost entry",
      edit: (r) => (r.gates.gates[1].lost = ["Item b, if you skipped it"]),
      leak: 'gate m7 lost "Item b, if you skipped it" names item b',
    },
    {
      name: "training rule line",
      edit: (r) => (r.training.rules[0].line = "Like Item d, but easier."),
      leak: "training rule Strength names item d",
    },
    {
      name: "POI name",
      edit: (r) => (r.pois.pois[0].name = "Gym next to Item e"),
      leak: "poi p1 names item e",
    },
    {
      name: "POI fee",
      edit: (r) => (r.pois.pois[0].fee = "Pay for Item d"),
      leak: "poi p1 names item d",
    },
    {
      name: "POI description",
      edit: (r) => (r.pois.pois[7].description = "Look past Item e."),
      leak: "poi lm1 names item e",
    },
    {
      name: "training challenge title",
      edit: (r) => (r.training.challenges[0].title = "Item e run"),
      leak: "training challenge ch1 names item e",
    },
    {
      name: "training challenge requirement",
      edit: (r) =>
        (r.training.challenges[0].requirement = "Hold Item c in one day."),
      leak: "training challenge ch1 names item c",
    },
    {
      name: "trophy name",
      edit: (r) => (r.trophies.trophies[0].name = "The Item e trophy"),
      leak: "trophy tr1 names item e",
    },
    {
      name: "trophy requirement",
      edit: (r) =>
        (r.trophies.trophies[1].requirement = "Hold Item d for a day."),
      leak: "trophy tr2 names item d",
    },
    {
      name: "collectible set name",
      edit: (r) => (r.collectibles.sets[0].name = "Set of Item e"),
      leak: "set s1 names item e",
    },
  ];

  it.each(leaking)("flags $name", ({ edit, leak }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(itemTitleLeaks(parseCurated(raw))).toContain(leak);
  });

  it.each([
    {
      name: "an item naming itself",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m7.items[1].how_to = "Get Item e first."),
    },
    {
      name: "an item naming one visible earlier",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m7.items[1].how_to = "Same as Item d, later."),
    },
    {
      name: "an item naming one visible at the same mission",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[2].how_to = "Best after ITEM C."),
    },
    {
      name: "an optional opening once the item is visible",
      edit: (r: FixtureRaw) => (r.missions.missions[11].note = "See Item d."),
    },
    {
      name: "a POI naming an item visible by then",
      edit: (r: FixtureRaw) =>
        (r.pois.pois[1].name = "Gym by Item d and Item c"),
    },
    {
      name: "a trophy naming an item visible by then",
      edit: (r: FixtureRaw) =>
        (r.trophies.trophies[3].requirement = "Hold Item d and Item c."),
    },
    {
      name: "a collectible set naming an item visible by then",
      edit: (r: FixtureRaw) =>
        (r.collectibles.sets[4].name = "Sets of Item d and Item c"),
    },
    {
      name: "a title only as part of a longer word",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[0].how_to = "Item abacus, Item bee, Item ee."),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(itemTitleLeaks(parseCurated(raw))).toEqual([]);
  });
});
