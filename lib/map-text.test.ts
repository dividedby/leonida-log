import { describe, expect, it } from "vitest";
import { parseCurated, type CuratedData } from "./curated";
import { areaSheetLockWords } from "./map-text";
import { addSpots, fixtureRaw } from "./test-fixtures/curated";

const base = () => parseCurated(addSpots(fixtureRaw()));

const withSpot = (location: string): CuratedData => {
  const data = base();
  return {
    ...data,
    collectibles: data.collectibles.map((s) => ({
      ...s,
      spots: s.spots?.map((p) => (p.id === "sp1-01" ? { ...p, location } : p)),
    })),
  };
};

// Each case puts a text on a different part of the sheet.
const cases: {
  name: string;
  put: (text: string) => CuratedData;
  where: string;
}[] = [
  { name: "a spot's location", put: withSpot, where: "spot sp1-01" },
  {
    name: "a set's name",
    put: (text) => ({
      ...base(),
      collectibles: base().collectibles.map((s) =>
        s.id === "sp1" ? { ...s, name: text } : s,
      ),
    }),
    where: "set sp1",
  },
  {
    name: "an item's title",
    put: (text) => ({
      ...base(),
      items: base().items.map((i) =>
        i.id === "a" ? { ...i, title: text } : i,
      ),
    }),
    where: "item a",
  },
  {
    name: "an optional mission's title",
    put: (text) => ({
      ...base(),
      optionalMissions: base().optionalMissions.map((o) =>
        o.slug === "o1" ? { ...o, title: text } : o,
      ),
    }),
    where: "optional o1",
  },
  {
    name: "a main mission's title",
    put: (text) => ({
      ...base(),
      missions: base().missions.map((m) =>
        m.slug === "m2" ? { ...m, title: text } : m,
      ),
    }),
    where: "mission m2",
  },
  {
    name: "an area's name",
    put: (text) => ({
      ...base(),
      areas: base().areas.map((a) =>
        a.slug === "r1" ? { ...a, name: text } : a,
      ),
    }),
    where: "area r1",
  },
  {
    name: "a POI's name",
    put: (text) => ({
      ...base(),
      pois: base().pois.map((p) => (p.id === "lm1" ? { ...p, name: text } : p)),
    }),
    where: "poi lm1",
  },
  {
    name: "a POI's fee",
    put: (text) => ({
      ...base(),
      pois: base().pois.map((p) => (p.id === "p1" ? { ...p, fee: text } : p)),
    }),
    where: "poi p1",
  },
  {
    name: "an easter egg's description (its spoiler bar)",
    put: (text) => ({
      ...base(),
      pois: base().pois.map((p) =>
        p.id === "ee1" ? { ...p, description: text } : p,
      ),
    }),
    where: "poi ee1",
  },
];

describe("areaSheetLockWords", () => {
  it("is empty for the fixture", () => {
    expect(areaSheetLockWords(base())).toEqual([]);
  });

  it.each(cases)("flags $name that says locked or unlock", ({ put, where }) => {
    expect(areaSheetLockWords(put("A locked gate"))).toEqual([
      `${where} says "locked"`,
    ]);
    expect(areaSheetLockWords(put("Unlocks later"))).toEqual([
      `${where} says "Unlock"`,
    ]);
  });

  it("leaves a landmark's description alone: a sheet shows its kind, not the description", () => {
    const data = base();
    const lm1 = {
      ...data,
      pois: data.pois.map((p) =>
        p.id === "lm1" ? { ...p, description: "A locked corner." } : p,
      ),
    };
    expect(areaSheetLockWords(lm1)).toEqual([]);
  });

  it.each(["Behind the lockup", "Beside the block"])(
    "allows %j, which only resembles the word",
    (location) => {
      expect(areaSheetLockWords(withSpot(location))).toEqual([]);
    },
  );
});
