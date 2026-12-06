import { describe, expect, it } from "vitest";
import { parseCurated } from "./curated";
import { fixtureRaw, type FixtureRaw } from "./test-fixtures/curated";
import {
  contentOverlap,
  longestSharedRun,
  nearCopies,
  trophyChapterNameLeaks,
  trophyMissionTitleLeaks,
  trophyNearCopies,
} from "./trophy-text";

// Missions m1..m8 are titled "Mission m1" ...; optionals "Optional o1" ...: o3
// opens at order 2, o4 at 5. Chapters "First Chapter" (m1) and "Second
// Chapter" (m5). Trophies: tr1 at m1, tr2 at m3, tr3 "Second Chapter" at m5,
// tr4 at m7.
describe("trophyMissionTitleLeaks", () => {
  it("is empty for the fixture", () => {
    expect(trophyMissionTitleLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  const leaking: {
    name: string;
    edit: (raw: FixtureRaw) => void;
    leak: string;
  }[] = [
    {
      name: "a name naming a later mission",
      edit: (r) => (r.trophies.trophies[0].name = "Survive Mission m3"),
      leak: "trophy tr1 names mission m3",
    },
    {
      name: "a requirement naming a later mission",
      edit: (r) =>
        (r.trophies.trophies[1].requirement = "Only after Mission m5."),
      leak: "trophy tr2 names mission m5",
    },
    {
      name: "a requirement naming a later optional mission",
      edit: (r) =>
        (r.trophies.trophies[0].requirement = "Finish Optional o3 first."),
      leak: "trophy tr1 names optional o3",
    },
  ];

  it.each(leaking)("flags $name", ({ edit, leak }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(trophyMissionTitleLeaks(parseCurated(raw))).toContain(leak);
  });

  it.each([
    {
      name: "the mission that awards it",
      edit: (r: FixtureRaw) =>
        (r.trophies.trophies[1].requirement = "Finish Mission m3."),
    },
    {
      name: "an earlier mission",
      edit: (r: FixtureRaw) =>
        (r.trophies.trophies[3].requirement = "Done Mission m4 already."),
    },
    {
      name: "an optional mission open by then",
      edit: (r: FixtureRaw) =>
        (r.trophies.trophies[3].requirement = "Try it with Optional o4."),
    },
    {
      name: "a title only as part of a longer word",
      edit: (r: FixtureRaw) =>
        (r.trophies.trophies[0].requirement = "Mission m22 and Mission m5x."),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(trophyMissionTitleLeaks(parseCurated(raw))).toEqual([]);
  });
});

describe("trophyChapterNameLeaks", () => {
  it("is empty for the fixture, whose tr3 is named after its own chapter at its own gate", () => {
    expect(trophyChapterNameLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  it.each([
    {
      name: "a requirement naming a chapter before it starts",
      edit: (r: FixtureRaw) =>
        (r.trophies.trophies[0].requirement = "Reach the Second Chapter."),
      leak: "trophy tr1 names chapter second-chapter",
    },
    {
      name: "a later chapter's title in another case",
      edit: (r: FixtureRaw) =>
        (r.trophies.trophies[1].requirement = "second chapter, again"),
      leak: "trophy tr2 names chapter second-chapter",
    },
  ])("flags $name", ({ edit, leak }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(trophyChapterNameLeaks(parseCurated(raw))).toContain(leak);
  });

  it.each([
    {
      name: "a requirement naming the chapter once it starts",
      edit: (r: FixtureRaw) =>
        (r.trophies.trophies[2].requirement = "Reach the Second Chapter."),
    },
    {
      name: "the first chapter from the start",
      edit: (r: FixtureRaw) =>
        (r.trophies.trophies[0].requirement = "Back in the first chapter."),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(trophyChapterNameLeaks(parseCurated(raw))).toEqual([]);
  });
});

describe("longestSharedRun", () => {
  it.each([
    ["Win a drone race", "Win a drone race at all 14 locations", 3],
    ["Win the drone race at the spot", "Win a drone race at a spot", 5],
    ["Register ten vehicles", "Register 10 vehicles with Scooter Bros", 3],
    ["twenty different races", "Win 20 different races", 3],
    ["twenty-five different races", "Win 25 different races", 3],
    ["Launder $250,000 now", "launder $250k", 2],
    ["Spend $100,000 in shops", "spend 100k in shops", 4],
    ["Kill 5 in ONE focus!", "five kills in one Focus use", 3],
    ["go north-east of Key Lento", "Go northeast of key lento", 6],
    ["inside Chicky's Tiki Bar", "inside Chicky’s Tiki Bar", 4],
    ["one two three", "three two one", 1],
    ["alpha beta", "gamma delta", 0],
    ["", "anything", 0],
  ])("%j against %j is %i words", (a, b, run) => {
    expect(longestSharedRun(a, b)).toBe(run);
  });
});

describe("contentOverlap", () => {
  it.each([
    // Function words and articles are dropped, numerals and stems are matched.
    ["Win the drone races at 14 spots", "win drone race at all 14 spots", 5],
    ["Registered ten vehicles", "Register 10 vehicle with Scooter Bros", 3],
    ["Rob and run at the end", "to of in on", 0],
  ])("%j against %j shares %i content words", (a, b, shared) => {
    expect(contentOverlap(a, b).shared).toBe(shared);
  });

  it("is the share of the first text's content words found in the second", () => {
    expect(contentOverlap("red fox jumps", "red fox sleeps").ratio).toBeCloseTo(
      2 / 3,
    );
  });
});

describe("trophyNearCopies", () => {
  const tr1Lines = ["Do the thing once, then rest.", "Another line entirely."];
  const copies = (requirement: string, lines = tr1Lines) => {
    const raw = fixtureRaw();
    raw.trophies.trophies[0].requirement = requirement;
    return trophyNearCopies(parseCurated(raw).trophies, { tr1: lines });
  };

  it("is empty when the requirement is in its own words", () => {
    expect(copies("Perform the task a single time.")).toEqual([]);
  });

  it.each([
    {
      name: "a run of four words",
      requirement: "You must do the thing once then",
    },
    {
      name: "a three-word requirement inside the line, ignoring case and punctuation",
      requirement: "DO the THING, once!",
    },
    {
      name: "the same words in another order",
      requirement: "Once the thing do then rest.",
    },
    {
      name: "the same sentence with one word swapped for another",
      requirement: "Do the item once, then rest.",
    },
    {
      name: "a reorder with an extra word and a different stem",
      requirement: "Then resting once you did the thing.",
    },
    {
      name: "the same words with the articles swapped",
      requirement: "Do a thing once, then the rest.",
    },
    {
      name: "the same words with a number written as a numeral or as a word",
      requirement: "Register ten vehicles with Scooter Bros",
      lines: ["Register 10 vehicles with Scooter Bros", "x"],
      copied: "Register 10 vehicles with Scooter Bros",
    },
    {
      name: "a whole three-word requirement taken from the text",
      requirement: "Thing, then rest.",
      lines: ["Do the thing, then rest.", "x"],
      copied: "Do the thing, then rest.",
    },
  ])("flags $name", ({ requirement, lines, copied }) => {
    const found = copies(requirement, lines);
    expect(found).toEqual([
      `trophy tr1 requirement copies "${copied ?? tr1Lines[0]}"`,
    ]);
  });

  it.each([
    {
      name: "a run of three words",
      requirement: "Do the thing quickly.",
    },
    {
      name: "a few shared words among many others",
      requirement: "Rest once you do something unrelated and different.",
    },
    {
      name: "a two-word requirement taken from the text",
      requirement: "Then rest.",
    },
  ])("allows $name", ({ requirement }) => {
    expect(copies(requirement)).toEqual([]);
  });

  it("only compares a trophy with its own lines", () => {
    const raw = fixtureRaw();
    raw.trophies.trophies[0].requirement = "Perform the task a single time";
    expect(
      trophyNearCopies(parseCurated(raw).trophies, {
        tr2: ["Perform the task a single time, quickly."],
      }),
    ).toEqual([]);
  });
});

describe("nearCopies", () => {
  it("returns each text's id with the line it copies, comparing a text only with its own lines", () => {
    const texts = [
      { id: "a", text: "Perform the task a single time" },
      { id: "b", text: "Perform the task a single time" },
    ];
    expect(
      nearCopies(texts, { a: ["Perform the task a single time, quickly."] }),
    ).toEqual([{ id: "a", line: "Perform the task a single time, quickly." }]);
  });
});
