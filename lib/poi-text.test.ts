import { describe, expect, it } from "vitest";
import { parseCurated } from "./curated";
import {
  itemPoiNameLeaks,
  poiChapterNameLeaks,
  poiMissionTitleLeaks,
  poiTrophyNameLeaks,
} from "./poi-text";
import { fixtureRaw, type FixtureRaw } from "./test-fixtures/curated";

// POIs (fixture order, index: id at mission): 0 p1 m1, 1 p2 m5, 2 sh1 m1, 3 sh2
// m5, 4 sf1 m3, 5 sv1 m5, 6 ac1 m2, 7 lm1 m1, 8 vp1 m6, 9 ee1 m7. Missions are
// "Mission m1" ...; o3 opens at order 2, o4 at 5. Chapters "First Chapter" (m1)
// and "Second Chapter" (m5). Trophies: tr1 m1, tr2 m3, tr3 "Second Chapter" m5,
// tr4 m7. Items: a m1, b m2, c m3, d m5, e m7.
describe("poiMissionTitleLeaks", () => {
  it("is empty for the fixture", () => {
    expect(poiMissionTitleLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  it.each([
    {
      name: "a name naming a later mission",
      edit: (r: FixtureRaw) => (r.pois.pois[0].name = "Gym from Mission m5"),
      leak: "poi p1 names mission m5",
    },
    {
      name: "a description naming a later mission",
      edit: (r: FixtureRaw) =>
        (r.pois.pois[7].description = "Best after Mission m3."),
      leak: "poi lm1 names mission m3",
    },
    {
      name: "a fee naming a later mission",
      edit: (r: FixtureRaw) => (r.pois.pois[0].fee = "$5 after Mission m2"),
      leak: "poi p1 names mission m2",
    },
    {
      name: "a name naming a later optional mission",
      edit: (r: FixtureRaw) => (r.pois.pois[2].name = "Shop near Optional o4"),
      leak: "poi sh1 names optional o4",
    },
  ])("flags $name", ({ edit, leak }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(poiMissionTitleLeaks(parseCurated(raw))).toContain(leak);
  });

  it.each([
    {
      name: "the mission the POI unlocks after",
      edit: (r: FixtureRaw) => (r.pois.pois[1].name = "Gym from Mission m5"),
    },
    {
      name: "an earlier mission and an optional mission open by then",
      edit: (r: FixtureRaw) =>
        (r.pois.pois[9].description = "Mission m4 with Optional o4."),
    },
    {
      name: "a title only as part of a longer word",
      edit: (r: FixtureRaw) =>
        (r.pois.pois[0].name = "Mission m22 and Mission m5x"),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(poiMissionTitleLeaks(parseCurated(raw))).toEqual([]);
  });
});

describe("poiChapterNameLeaks", () => {
  it("is empty for the fixture", () => {
    expect(poiChapterNameLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  it("flags a name or description naming a chapter before it starts, in any case", () => {
    const raw = fixtureRaw();
    raw.pois.pois[0].name = "second chapter gym";
    raw.pois.pois[7].description = "Seen in the SECOND CHAPTER.";
    expect(poiChapterNameLeaks(parseCurated(raw))).toEqual([
      "poi p1 names chapter second-chapter",
      "poi lm1 names chapter second-chapter",
    ]);
  });

  it.each([
    {
      name: "a chapter once it starts",
      edit: (r: FixtureRaw) => (r.pois.pois[1].name = "Second Chapter gym"),
    },
    {
      name: "the first chapter from the start",
      edit: (r: FixtureRaw) => (r.pois.pois[0].name = "First Chapter gym"),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(poiChapterNameLeaks(parseCurated(raw))).toEqual([]);
  });
});

describe("poiTrophyNameLeaks", () => {
  it("is empty for the fixture", () => {
    expect(poiTrophyNameLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  it.each([
    {
      name: "a trophy that shows later than the POI",
      edit: (r: FixtureRaw) => (r.pois.pois[0].name = "Trophy tr2 gym"),
      leak: "poi p1 names trophy tr2",
    },
    {
      name: "a trophy named in a description",
      edit: (r: FixtureRaw) =>
        (r.pois.pois[7].description = "TROPHY TR4, found here."),
      leak: "poi lm1 names trophy tr4",
    },
  ])("flags $name", ({ edit, leak }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(poiTrophyNameLeaks(parseCurated(raw))).toContain(leak);
  });

  it.each([
    {
      name: "a trophy already visible at the POI's mission",
      edit: (r: FixtureRaw) => (r.pois.pois[1].name = "Trophy tr2 gym"),
    },
    {
      name: "a trophy name only as part of a longer word",
      edit: (r: FixtureRaw) =>
        (r.pois.pois[0].name = "Trophy tr22 and Trophy tr4x"),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(poiTrophyNameLeaks(parseCurated(raw))).toEqual([]);
  });
});

describe("itemPoiNameLeaks", () => {
  it("is empty for the fixture", () => {
    expect(itemPoiNameLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  it.each([
    {
      name: "an item's how_to",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[0].how_to = "Buy it at Place sh2."),
      leak: "item a names poi sh2",
    },
    {
      name: "an item's location",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[1].location = "Behind place EE1."),
      leak: "item b names poi ee1",
    },
    {
      name: "an item's title",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[2].title = "Item at Place p2"),
      leak: "item c names poi p2",
    },
  ])(
    "flags $name naming a POI that is hidden at the item's gate",
    ({ edit, leak }) => {
      const raw = fixtureRaw();
      edit(raw);
      expect(itemPoiNameLeaks(parseCurated(raw))).toContain(leak);
    },
  );

  it.each([
    {
      name: "a POI visible at the item's mission",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m7.items[0].location = "Next to Place sh2."),
    },
    {
      name: "a POI visible earlier",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m7.items[1].how_to = "Same corner as Place lm1."),
    },
    {
      name: "a POI name only as part of a longer word",
      edit: (r: FixtureRaw) =>
        (r.itemFiles.m3.items[0].how_to = "Place sh22 and Place sh2x."),
    },
  ])("allows an item naming $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(itemPoiNameLeaks(parseCurated(raw))).toEqual([]);
  });
});
