import { describe, expect, it } from "vitest";
import { areaTextLeaks } from "./area-text";
import { parseCurated, spotTexts } from "./curated";
import { itemTitleLeaks } from "./item-text";
import { sourceNameLeaks } from "./source-text";
import {
  spotChapterNameLeaks,
  spotMissionTitleLeaks,
  spotNearCopies,
  spotPoiNameLeaks,
  spotTrophyNameLeaks,
} from "./spot-text";
import { addSpots, fixtureRaw } from "./test-fixtures/curated";

// Spots (see addSpots): sp1-01 shows at m1, sp1-02 at m3 and sp3-02 at m6.
// Missions are "Mission m1" ...; chapters "First Chapter" (m1) and "Second
// Chapter" (m5); trophies tr1 (m1), tr2 (m3), tr3 "Second Chapter" (m5) and tr4
// (m7); POIs "Place sh1" (m1) and "Place sh2" (m5); areas "Region One" (m1),
// "Region Two" (m5), "District One" (m6); items "Item a" (m1) and "Item d" (m5).
const build = (location: string, id = "sp1-01") => {
  const raw = addSpots(fixtureRaw());
  const spot = raw.collectibles.sets
    .flatMap((s) => (s.spots ?? []) as { id: string; location: string }[])
    .find((s) => s.id === id)!;
  spot.location = location;
  return parseCurated(raw);
};

describe("spotTexts", () => {
  it("yields each spot's location at its own gate", () => {
    const data = parseCurated(addSpots(fixtureRaw()));
    expect(spotTexts(data.collectibles)).toContainEqual({
      where: "spot sp1-02",
      text: "Inside the flooded storm drain below the overpass.",
      visibleAfter: "m3",
    });
    expect(spotTexts(data.collectibles)).toHaveLength(8);
  });

  it("yields nothing for sets with no spots", () => {
    expect(spotTexts(parseCurated(fixtureRaw()).collectibles)).toEqual([]);
  });
});

describe("the text rules over a spot's location", () => {
  it("are empty for the fixture", () => {
    const data = parseCurated(addSpots(fixtureRaw()));
    expect(spotMissionTitleLeaks(data)).toEqual([]);
    expect(spotChapterNameLeaks(data)).toEqual([]);
    expect(spotTrophyNameLeaks(data)).toEqual([]);
    expect(spotPoiNameLeaks(data)).toEqual([]);
    expect(areaTextLeaks(data)).toEqual([]);
    expect(itemTitleLeaks(data)).toEqual([]);
    expect(sourceNameLeaks(data)).toEqual([]);
  });

  it.each([
    {
      name: "a later mission",
      leaks: spotMissionTitleLeaks,
      text: "Past Mission m3 on the quay.",
      leak: "spot sp1-01 names mission m3",
    },
    {
      name: "a later optional mission",
      leaks: spotMissionTitleLeaks,
      text: "Near Optional o4 on the quay.",
      leak: "spot sp1-01 names optional o4",
    },
    {
      name: "a chapter before it starts",
      leaks: spotChapterNameLeaks,
      text: "Where the Second Chapter begins.",
      leak: "spot sp1-01 names chapter second-chapter",
    },
    {
      name: "a trophy hidden at the spot's gate",
      leaks: spotTrophyNameLeaks,
      text: "Worth a Trophy tr2 on the quay.",
      leak: "spot sp1-01 names trophy tr2",
    },
    {
      name: "a POI hidden at the spot's gate",
      leaks: spotPoiNameLeaks,
      text: "Behind Place sh2 on the quay.",
      leak: "spot sp1-01 names poi sh2",
    },
    {
      name: "an area hidden at the spot's gate",
      leaks: areaTextLeaks,
      text: "Out in Region Two somewhere.",
      leak: "spot sp1-01 names Region Two",
    },
    {
      name: "an item title hidden at the spot's gate",
      leaks: itemTitleLeaks,
      text: "Next to Item d on the quay.",
      leak: "spot sp1-01 names item d",
    },
    {
      name: "a source",
      leaks: sourceNameLeaks,
      text: "Where PowerPyx says to look.",
      leak: "spot sp1-01 names PowerPyx",
    },
    {
      name: "an attribution",
      leaks: sourceNameLeaks,
      text: "Some guides list it by the quay.",
      leak: "spot sp1-01 says some guides",
    },
  ])("flag $name", ({ leaks, text, leak }) => {
    expect(leaks(build(text))).toContain(leak);
  });

  it.each([
    {
      name: "the spot's own mission, a visible trophy, POI, area and item",
      leaks: [
        spotMissionTitleLeaks,
        spotTrophyNameLeaks,
        spotPoiNameLeaks,
        areaTextLeaks,
        itemTitleLeaks,
      ],
      // sp1-02 shows at m3: Mission m3, Trophy tr2, Place sf1 are reachable.
      text: "After Mission m3, by Trophy tr2 and Place sf1 in Region One, Item a.",
      id: "sp1-02",
    },
    {
      name: "a name only as part of a longer word",
      leaks: [spotMissionTitleLeaks, spotPoiNameLeaks, areaTextLeaks],
      text: "Mission m22 and Place sh22 near Region Twofold.",
      id: "sp1-01",
    },
  ])("allow $name", ({ leaks, text, id }) => {
    const data = build(text, id);
    for (const leak of leaks) expect(leak(data)).toEqual([]);
  });

  it("read a spot's own gate, not its set's: a later spot may name a later area", () => {
    // sp1-03 shows at m5, when Region Two is open.
    expect(
      areaTextLeaks(build("Out in Region Two somewhere.", "sp1-03")),
    ).toEqual([]);
  });
});

describe("spotNearCopies", () => {
  const data = parseCurated(addSpots(fixtureRaw()));

  it("passes a spot with no fixture entry, and every spot against an empty map", () => {
    expect(spotNearCopies(data, {})).toEqual([]);
    expect(spotNearCopies(data, { "other-spot": ["Anything at all"] })).toEqual(
      [],
    );
  });

  it("flags a location that is a near copy of one of its summary lines", () => {
    const copies = spotNearCopies(data, {
      "sp1-01": ["Behind the old cannery, beneath a pier crane"],
    });
    expect(copies).toEqual([
      'spot sp1-01 location copies "Behind the old cannery, beneath a pier crane"',
    ]);
  });

  it("passes a location in its own words", () => {
    expect(
      spotNearCopies(data, {
        "sp1-01": ["Wreck south of the harbour mouth, 20 m down"],
      }),
    ).toEqual([]);
  });
});
