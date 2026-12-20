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
import { addSections, addSpots, fixtureRaw } from "./test-fixtures/curated";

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

// Title words (ADR 0002, amended 2026-12-20): m5 "Crosstown Traffic" with the
// word Crosstown, and o4 (opens at m5) "Midnight Harbour Swim" with Harbour.
// sp1-01 shows at m1, sp1-03 at m5.
describe("title words over a spot's location", () => {
  const buildWords = (location: string, id = "sp1-01") => {
    const raw = addSpots(fixtureRaw());
    raw.missions.missions[4].title = "Crosstown Traffic";
    raw.missions.missions[4].title_words = ["Crosstown"];
    raw.missions.missions[11].title = "Midnight Harbour Swim";
    raw.missions.missions[11].title_words = ["Harbour"];
    const spot = raw.collectibles.sets
      .flatMap((s) => (s.spots ?? []) as { id: string; location: string }[])
      .find((s) => s.id === id)!;
    spot.location = location;
    return parseCurated(raw);
  };

  it.each([
    {
      name: "a later main mission",
      text: "Crosstown: behind the fish market.",
      leak: "spot sp1-01 names mission m5",
    },
    {
      name: "a later optional mission",
      text: "Down by the harbour wall.",
      leak: "spot sp1-01 names optional o4",
    },
  ])("flag a word of $name", ({ text, leak }) => {
    expect(spotMissionTitleLeaks(buildWords(text))).toContain(leak);
  });

  it.each([
    {
      name: "at the mission that owns the word",
      id: "sp1-03",
      text: "Crosstown: behind the fish market.",
    },
    { name: "after it", id: "sp1-03", text: "Down by the harbour wall." },
    {
      name: "as part of a longer word",
      id: "sp1-01",
      text: "Crosstowns and harbours.",
    },
  ])("allow the word $name", ({ id, text }) => {
    expect(spotMissionTitleLeaks(buildWords(text, id))).toEqual([]);
  });
});

describe("the text rules over a spot's section", () => {
  // addSections: sec1-01 shows at m2 (Harbour Quay Zone), sec1-02 at m3
  // (Foghorn Reach); the set itself opens at m2.
  const buildSection = (section: string, id = "sec1-01") => {
    const raw = addSections(fixtureRaw());
    const spots = raw.collectibles.sets.flatMap(
      (s) => (s.spots ?? []) as { id: string; section?: string }[],
    );
    // Rename the whole section, so the set keeps its three.
    const old = spots.find((s) => s.id === id)!.section;
    for (const spot of spots) {
      if (spot.section === old) spot.section = section;
    }
    return parseCurated(raw);
  };

  it("yields each section as a text of its own, at the spot's gate", () => {
    const texts = spotTexts(
      parseCurated(addSections(fixtureRaw())).collectibles,
    );
    expect(texts).toContainEqual({
      where: "spot sec1-02",
      text: "Foghorn Reach",
      visibleAfter: "m3",
    });
    expect(texts).toContainEqual({
      where: "spot sec1-02",
      text: "Under the foghorn platform stairs.",
      visibleAfter: "m3",
    });
    // 8 spots with a location, then 5 with a location and a section.
    expect(texts).toHaveLength(18);
  });

  it("yields no section text for a spot without one", () => {
    const data = parseCurated(addSpots(fixtureRaw()));
    expect(spotTexts(data.collectibles).map((t) => t.text)).not.toContain("");
  });

  it("are empty for the fixture", () => {
    const data = parseCurated(addSections(fixtureRaw()));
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
      text: "Past Mission m3",
      leak: "spot sec1-01 names mission m3",
    },
    {
      name: "a later optional mission",
      leaks: spotMissionTitleLeaks,
      text: "Near Optional o4",
      leak: "spot sec1-01 names optional o4",
    },
    {
      name: "a chapter before it starts",
      leaks: spotChapterNameLeaks,
      text: "The Second Chapter",
      leak: "spot sec1-01 names chapter second-chapter",
    },
    {
      name: "a trophy hidden at the spot's gate",
      leaks: spotTrophyNameLeaks,
      text: "By Trophy tr2",
      leak: "spot sec1-01 names trophy tr2",
    },
    {
      name: "a POI hidden at the spot's gate",
      leaks: spotPoiNameLeaks,
      text: "Behind Place sh2",
      leak: "spot sec1-01 names poi sh2",
    },
    {
      name: "an area hidden at the spot's gate",
      leaks: areaTextLeaks,
      text: "Out in Region Two",
      leak: "spot sec1-01 names Region Two",
    },
    {
      name: "an item title hidden at the spot's gate",
      leaks: itemTitleLeaks,
      text: "Next to Item d",
      leak: "spot sec1-01 names item d",
    },
    {
      name: "a source",
      leaks: sourceNameLeaks,
      text: "Where PowerPyx says",
      leak: "spot sec1-01 names PowerPyx",
    },
    {
      name: "an attribution",
      leaks: sourceNameLeaks,
      text: "Some guides list it",
      leak: "spot sec1-01 says some guides",
    },
  ])("flag $name", ({ leaks, text, leak }) => {
    expect(leaks(buildSection(text))).toContain(leak);
  });

  it("read the spot's own gate: a section may name what its spot has reached", () => {
    // sec1-02 shows at m3: Mission m3 and Trophy tr2 are reachable.
    const data = buildSection("After Mission m3 and Trophy tr2", "sec1-02");
    expect(spotMissionTitleLeaks(data)).toEqual([]);
    expect(spotTrophyNameLeaks(data)).toEqual([]);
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

  describe("per sentence (owner ruling 2026-12-04)", () => {
    const entry =
      "Take the lift to the roof of the law building. Go through the roof door onto the ledge. Plastic chairs sit near the edge.";
    const copies = (location: string, line: string) =>
      spotNearCopies(build(location), { "sp1-01": [line] });

    it("passes a how-to whose facts are spread across a long entry's sentences", () => {
      // 9 of its 11 content words are in the entry, but at most 4 in any one sentence.
      expect(
        copies(
          "Law building lift up, then ledge past roof door, near plastic chairs.",
          entry,
        ),
      ).toEqual([]);
    });

    it.each([
      {
        name: "a verbatim source sentence",
        location: "Go through the roof door onto the ledge.",
      },
      {
        name: "a source sentence with one verb swapped",
        location: "Walk through the roof door onto the ledge.",
      },
      {
        name: "a source sentence reordered, from a long entry",
        location: "Ledge onto, roof door, through: go.",
      },
    ])("flags $name", ({ location }) => {
      expect(copies(location, entry)).toEqual([
        `spot sp1-01 location copies "${entry}"`,
      ]);
    });

    it.each([
      {
        abbreviation: "St.",
        line: "Take Dr. Quinn St. north to the bank.",
        location: "North bank, Quinn St by the Dr.",
      },
      {
        abbreviation: "No.",
        line: "Meet the dealer at Gate No. 7 near the old pier.",
        location: "Pier near gate 7, no dealer.",
      },
    ])("does not split a sentence at $abbreviation", ({ line, location }) => {
      expect(copies(location, line)).toHaveLength(1);
    });
  });

  describe("hyphenated and joined spellings of a direction", () => {
    const copies = (location: string, line: string) =>
      spotNearCopies(build(location), { "sp1-01": [line] });

    it.each([
      {
        name: "a hyphenated direction against the joined source",
        location: "Wreck north-east of Key Lento, beyond the old pier.",
        line: "Wreck northeast of Key Lento lies far out.",
      },
      {
        name: "a joined direction against the hyphenated source",
        location: "Wreck southwest of Key Lento, beyond the old pier.",
        line: "Wreck south-west of Key Lento lies far out.",
      },
    ])("counts $name in the shared run", ({ location, line }) => {
      expect(copies(location, line)).toHaveLength(1);
    });

    it("counts hyphenated directions in the per-sentence overlap", () => {
      expect(
        copies(
          "Quarry by the lake, south-west and north-east.",
          "Go northeast then southwest past the quarry by the lake.",
        ),
      ).toHaveLength(1);
    });
  });

  describe("possessives", () => {
    it("counts a name without its apostrophe in the shared run", () => {
      expect(
        spotNearCopies(
          build(
            "Orca: find a table inside Chickys Tiki Bar, the Southwind joint with live music.",
          ),
          { "sp1-01": ["Find a table inside Chicky's Tiki Bar."] },
        ),
      ).toHaveLength(1);
    });
  });
});
