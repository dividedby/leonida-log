import { describe, expect, it } from "vitest";
import { parseCurated } from "./curated";
import { fixtureRaw, type FixtureRaw } from "./test-fixtures/curated";
import {
  itemChapterNameLeaks,
  itemMissionTitleLeaks,
  itemTrophyNameLeaks,
  itemOptionalNameLeaks,
  itemTitleLeaks,
  optionalChapterNameLeaks,
  optionalMissionOptionalNameLeaks,
  optionalMissionTitleLeaks,
  optionalTrophyNameLeaks,
} from "./item-text";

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

describe("itemTitleLeaks on aliases (ADR 0020)", () => {
  it.each([
    {
      name: "an item alias naming a hidden item",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[0].aliases = ["Like Item e"]),
      leak: "item a names item e",
    },
    {
      name: "an optional mission alias naming a hidden item",
      edit: (r: FixtureRaw) =>
        (r.missions.missions[8].aliases = ["Before Item d"]),
      leak: "optional o1 names item d",
    },
    {
      name: "a POI alias naming a hidden item",
      edit: (r: FixtureRaw) => (r.pois.pois[0].aliases = ["Item e spot"]),
      leak: "poi p1 names item e",
    },
  ])("flags $name", ({ edit, leak }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(itemTitleLeaks(parseCurated(raw))).toContain(leak);
  });

  it.each([
    {
      name: "an item alias naming an item visible by then",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m7.items[0].aliases = ["Like Item b"]),
    },
    {
      name: "a POI alias naming an item visible by then",
      edit: (r: FixtureRaw) => (r.pois.pois[1].aliases = ["Item d spot"]),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(itemTitleLeaks(parseCurated(raw))).toEqual([]);
  });
});

// Main missions are "Mission m1" ... "Mission m8". Item a is visible at m1 with
// gate m3, d at m5 with gate m7; o1 opens at m1 and closes at m3, o4 opens at m5.
describe("itemMissionTitleLeaks", () => {
  it("is empty for the fixture", () => {
    expect(itemMissionTitleLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  it.each([
    {
      name: "how_to",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[0].how_to = "Do it after Mission m5."),
      leak: "a names Mission m5",
    },
    {
      name: "an alias",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[0].aliases = ["Mission m5 bike"]),
      leak: "a names Mission m5",
    },
  ])("flags a later mission in $name", ({ edit, leak }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(itemMissionTitleLeaks(parseCurated(raw))).toContain(leak);
  });

  it.each([
    {
      name: "its own gate, in an alias",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[0].aliases = ["Before Mission m3"]),
    },
    {
      name: "a mission it can already see, in an alias",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m7.items[0].aliases = ["After Mission m4"]),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(itemMissionTitleLeaks(parseCurated(raw))).toEqual([]);
  });

  it("flags a later main mission's alias, as it does its title (ADR 0020, amended 2026-12-04)", () => {
    const raw = fixtureRaw();
    raw.missions.missions[4].aliases = ["The Quarry Errand"];
    raw.itemFiles.m3.items[0].how_to = "Not before the Quarry Errand.";
    expect(itemMissionTitleLeaks(parseCurated(raw))).toEqual([
      "a names The Quarry Errand",
    ]);
  });

  it("flags the extra titles it is given", () => {
    const raw = fixtureRaw();
    raw.itemFiles.m3.items[0].aliases = ["Honest Abe"];
    const data = parseCurated(raw);
    expect(itemMissionTitleLeaks(data)).toEqual([]);
    expect(itemMissionTitleLeaks(data, ["Honest Abe"])).toEqual([
      "a names Honest Abe",
    ]);
  });
});

describe("itemOptionalNameLeaks", () => {
  it("is empty for the fixture", () => {
    expect(itemOptionalNameLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  it.each([
    {
      name: "how_to",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[0].how_to = "Start Optional o4 first."),
    },
    {
      name: "an alias",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[0].aliases = ["Optional o4 bike"]),
    },
  ])("flags an optional mission that opens later, in $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(itemOptionalNameLeaks(parseCurated(raw))).toEqual([
      "a names Optional o4",
    ]);
  });

  it("allows an optional mission already open, in an alias", () => {
    const raw = fixtureRaw();
    raw.itemFiles.m7.items[0].aliases = ["Optional o4 bike"];
    expect(itemOptionalNameLeaks(parseCurated(raw))).toEqual([]);
  });
});

describe("optionalMissionTitleLeaks", () => {
  it("is empty for the fixture", () => {
    expect(optionalMissionTitleLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  it.each([
    {
      name: "note",
      edit: (r: FixtureRaw) =>
        (r.missions.missions[8].note = "See Mission m5."),
    },
    {
      name: "alias",
      edit: (r: FixtureRaw) =>
        (r.missions.missions[8].aliases = ["Mission m5 wedding"]),
    },
  ])("flags a main mission after the anchor, in the $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(optionalMissionTitleLeaks(parseCurated(raw))).toEqual([
      "o1 names Mission m5",
    ]);
  });

  it.each([
    {
      name: "the gate it closes at, in an alias",
      edit: (r: FixtureRaw) =>
        (r.missions.missions[8].aliases = ["Before Mission m3"]),
    },
    {
      name: "a mission at or before its anchor, in an alias",
      edit: (r: FixtureRaw) =>
        (r.missions.missions[11].aliases = ["After Mission m5"]),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(optionalMissionTitleLeaks(parseCurated(raw))).toEqual([]);
  });
});

// Chapters "First Chapter" (m1) and "Second Chapter" (m5); trophies "Trophy tr1"
// (m1), "Trophy tr2" (m3), "Second Chapter" (m5, tr3) and "Trophy tr4" (m7).
// Items: a m1, b m2, c m3, d m5. Optionals: o1 opens m1, o4 opens m5.
describe.each([
  {
    rule: "chapter",
    leaks: { item: itemChapterNameLeaks, optional: optionalChapterNameLeaks },
    hidden: "Second Chapter",
    shown: "First Chapter",
    named: "chapter second-chapter",
    // d and o4 show at m5, where the second chapter starts.
    reached: "Second Chapter",
  },
  {
    rule: "trophy",
    leaks: { item: itemTrophyNameLeaks, optional: optionalTrophyNameLeaks },
    hidden: "Trophy tr4",
    shown: "Trophy tr2",
    named: "trophy tr4",
    reached: "Trophy tr2",
  },
])("$rule names in item and optional mission text", (c) => {
  it("is empty for the fixture", () => {
    const data = parseCurated(fixtureRaw());
    expect(c.leaks.item(data)).toEqual([]);
    expect(c.leaks.optional(data)).toEqual([]);
  });

  it.each([
    {
      name: "item how_to",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[0].how_to = `Before ${c.hidden}.`),
      who: "item",
      leak: `item a names ${c.named}`,
    },
    {
      name: "item location",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[1].location = `Past ${c.hidden.toUpperCase()}`),
      who: "item",
      leak: `item b names ${c.named}`,
    },
    {
      name: "item alias",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[0].aliases = [`The ${c.hidden} bike`]),
      who: "item",
      leak: `item a names ${c.named}`,
    },
    {
      name: "optional mission note",
      edit: (r: FixtureRaw) =>
        (r.missions.missions[8].note = `See ${c.hidden}.`),
      who: "optional",
      leak: `optional o1 names ${c.named}`,
    },
    {
      name: "optional mission alias",
      edit: (r: FixtureRaw) =>
        (r.missions.missions[8].aliases = [`${c.hidden} party`]),
      who: "optional",
      leak: `optional o1 names ${c.named}`,
    },
  ])("flags a hidden name in an $name", ({ edit, who, leak }) => {
    const raw = fixtureRaw();
    edit(raw);
    const data = parseCurated(raw);
    expect(c.leaks[who as "item" | "optional"](data)).toContain(leak);
  });

  it.each([
    {
      name: "an item alias at the gate that reveals it",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m7.items[0].aliases = [`${c.reached} bike`]),
      who: "item",
    },
    {
      name: "an optional alias at the gate that reveals it",
      edit: (r: FixtureRaw) =>
        (r.missions.missions[11].aliases = [`${c.reached} party`]),
      who: "optional",
    },
    {
      name: "an item alias naming one already shown",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[2].aliases = [`The ${c.shown} bike`]),
      who: "item",
    },
    {
      name: "a name only inside a longer word",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[0].aliases = [`${c.hidden}s bike`]),
      who: "item",
    },
  ])("allows $name", ({ edit, who }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(c.leaks[who as "item" | "optional"](parseCurated(raw))).toEqual([]);
  });
});

// Optionals: o1 and o2 open at m1, o3 at m2, o4 at m5.
describe("optionalMissionOptionalNameLeaks", () => {
  it("is empty for the fixture", () => {
    expect(
      optionalMissionOptionalNameLeaks(parseCurated(fixtureRaw())),
    ).toEqual([]);
  });

  it.each([
    {
      name: "note",
      edit: (r: FixtureRaw) =>
        (r.missions.missions[8].note = "Then start Optional o4."),
    },
    {
      name: "alias",
      edit: (r: FixtureRaw) =>
        (r.missions.missions[8].aliases = ["Optional o4 wedding"]),
    },
  ])("flags an optional mission that opens later, in the $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(optionalMissionOptionalNameLeaks(parseCurated(raw))).toEqual([
      "o1 names Optional o4",
    ]);
  });

  it.each([
    {
      name: "an alias at the gate that opens it",
      edit: (r: FixtureRaw) =>
        (r.missions.missions[11].aliases = ["Optional o3 swim"]),
    },
    {
      name: "an alias naming one that opens at the same time",
      edit: (r: FixtureRaw) =>
        (r.missions.missions[8].aliases = ["Optional o2 wedding"]),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(optionalMissionOptionalNameLeaks(parseCurated(raw))).toEqual([]);
  });
});

// Title words (ADR 0002, amended 2026-12-20): m5 is "Crosstown Traffic" with the
// word Crosstown, and o4 (opens at m5) "Midnight Harbour Swim" with Harbour.
// Item a shows at m1, item d at m5; o1 opens at m1.
describe("title words in the main and optional mission rules", () => {
  const withWords = (edit: (r: FixtureRaw) => void) => {
    const raw = fixtureRaw();
    raw.missions.missions[4].title = "Crosstown Traffic";
    raw.missions.missions[4].title_words = ["Crosstown"];
    raw.missions.missions[11].title = "Midnight Harbour Swim";
    raw.missions.missions[11].title_words = ["Harbour"];
    edit(raw);
    return parseCurated(raw);
  };

  it("is empty for the fixture with the words and no text naming them", () => {
    const data = withWords(() => {});
    expect(itemMissionTitleLeaks(data)).toEqual([]);
    expect(itemOptionalNameLeaks(data)).toEqual([]);
    expect(optionalMissionTitleLeaks(data)).toEqual([]);
    expect(optionalMissionOptionalNameLeaks(data)).toEqual([]);
  });

  it.each([
    {
      name: "an item how_to before a later main mission",
      rule: itemMissionTitleLeaks,
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[0].how_to = "Head into Crosstown first."),
      leak: "a names Crosstown",
    },
    {
      name: "an item alias before a later main mission",
      rule: itemMissionTitleLeaks,
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[0].aliases = ["Crosstown bike"]),
      leak: "a names Crosstown",
    },
    {
      name: "an item how_to before an optional mission opens",
      rule: itemOptionalNameLeaks,
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[0].how_to = "Ride past the harbour."),
      leak: "a names Midnight Harbour Swim",
    },
    {
      name: "an optional mission note before a later main mission",
      rule: optionalMissionTitleLeaks,
      edit: (r: FixtureRaw) =>
        (r.missions.missions[8].note = "Wait until Crosstown."),
      leak: "o1 names Crosstown",
    },
    {
      name: "an optional mission note before another optional mission opens",
      rule: optionalMissionOptionalNameLeaks,
      edit: (r: FixtureRaw) =>
        (r.missions.missions[8].note = "Down at the Harbour."),
      leak: "o1 names Midnight Harbour Swim",
    },
  ])("flags $name", ({ rule, edit, leak }) => {
    expect(rule(withWords(edit))).toContain(leak);
  });

  it.each([
    {
      name: "an item shown with the main mission",
      rule: itemMissionTitleLeaks,
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m7.items[0].how_to = "Crosstown is behind you."),
    },
    {
      name: "an item shown once the optional mission opens",
      rule: itemOptionalNameLeaks,
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m7.items[0].how_to = "Ride past the harbour."),
    },
    {
      name: "an optional mission opened with the main mission",
      rule: optionalMissionTitleLeaks,
      edit: (r: FixtureRaw) =>
        (r.missions.missions[11].note = "Crosstown is open."),
    },
  ])("allows the word in $name", ({ rule, edit }) => {
    expect(rule(withWords(edit))).toEqual([]);
  });
});
