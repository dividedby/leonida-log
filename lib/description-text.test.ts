import { describe, expect, it } from "vitest";
import { parseCurated } from "./curated";
import {
  descriptionLeaks,
  descriptionNearCopies,
  missionSearchTextLeaks,
} from "./description-text";
import { fixtureRaw, type FixtureRaw } from "./test-fixtures/curated";

// Missions m1..m4 are in "First Chapter", m5..m8 in "Second Chapter"; m6
// carries the description "A job in Region One.", m2 "An opening job.". Hidden
// at the first mission: region Region Two and district District One (m5, m6),
// item d (m5), optional o4 (m5), POI p2 (m5), trophy tr2 (m3) and set s3 (m2).
const leaksOf = (edit: (raw: FixtureRaw) => void) => {
  const raw = fixtureRaw();
  edit(raw);
  return descriptionLeaks(parseCurated(raw));
};
const describeM2 = (text: string) => (r: FixtureRaw) =>
  (r.missions.missions[1].description = text);

describe("descriptionLeaks", () => {
  it("is empty for the fixture", () => {
    expect(leaksOf(() => {})).toEqual([]);
  });

  it.each([
    {
      name: "a later mission of its own chapter",
      text: "Before Mission m3.",
      leak: "mission m2 description names mission m3",
    },
    {
      name: "a mission of a later chapter",
      text: "Then Mission m5.",
      leak: "mission m2 description names mission m5",
    },
    {
      name: "a main mission of another chapter, even an earlier one",
      edit: (r: FixtureRaw) => {
        r.missions.missions[5].description = "After Mission m1.";
      },
      leak: "mission m6 description names mission m1",
    },
    {
      name: "a chapter, its own included",
      text: "Part of First Chapter.",
      leak: "mission m2 description names chapter first-chapter",
    },
    {
      name: "an area not open at the first mission",
      text: "Out in Region Two.",
      leak: "mission m2 description names area r2",
    },
    {
      name: "an item not visible at the first mission",
      text: "Take Item d along.",
      leak: "mission m2 description names item d",
    },
    {
      name: "an optional mission not open at the first mission",
      text: "Not Optional o4.",
      leak: "mission m2 description names optional o4",
    },
    {
      name: "a POI not visible at the first mission",
      text: "Visit Place p2.",
      leak: "mission m2 description names poi p2",
    },
    {
      name: "a trophy not visible at the first mission",
      text: "Earn Trophy tr2.",
      leak: "mission m2 description names trophy tr2",
    },
    {
      name: "a collectible set not visible at the first mission",
      text: "Find Set s3.",
      leak: "mission m2 description names set s3",
    },
    {
      name: "an alias of a hidden item",
      edit: (r: FixtureRaw) => {
        r.itemFiles.m7.items[0].aliases = ["the Hidden Thing"];
        describeM2("Bring the Hidden Thing.")(r);
      },
      leak: "mission m2 description names item d",
    },
    {
      name: "an alias of an unopened optional mission",
      edit: (r: FixtureRaw) => {
        const o4 = r.missions.missions.find((m) => m.slug === "o4");
        if (o4) o4.aliases = ["the Late Errand"];
        describeM2("Skip the Late Errand.")(r);
      },
      leak: "mission m2 description names optional o4",
    },
    {
      name: "an alias of a hidden POI",
      edit: (r: FixtureRaw) => {
        r.pois.pois[1].aliases = ["the Back Gym"];
        describeM2("Lift at the Back Gym.")(r);
      },
      leak: "mission m2 description names poi p2",
    },
  ])("flags a description naming $name", ({ text, edit, leak }) => {
    expect(leaksOf(edit ?? describeM2(text))).toContain(leak);
  });

  it.each([
    {
      name: "its own title",
      edit: describeM2("Mission m2 starts here."),
    },
    {
      name: "an earlier mission of its own chapter",
      edit: describeM2("Picks up after Mission m1."),
    },
    {
      name: "an area, optional mission, POI, trophy, set and item open at the first mission",
      edit: describeM2(
        "In Region One with Optional o1, Place p1, Trophy tr1, Set s1 and Item a.",
      ),
    },
    {
      name: "a title only as part of a longer word",
      edit: describeM2("Mission m33 and Mission m5x."),
    },
  ])("allows a description naming $name", ({ edit }) => {
    expect(leaksOf(edit)).toEqual([]);
  });
});

describe("descriptionNearCopies", () => {
  const copies = (text: string, lines: string[]) => {
    const raw = fixtureRaw();
    raw.missions.missions[1].description = text;
    return descriptionNearCopies(parseCurated(raw), { m2: lines });
  };

  it("is empty when the description is in its own words", () => {
    expect(copies("Meet Cal at the dock.", ["Brian briefs Jason"])).toEqual([]);
  });

  it("flags a description that shares a run of four words with a line", () => {
    expect(
      copies("Cal meets Jason at the old dock", [
        "Jason waits at the old dock for Cal",
      ]),
    ).toEqual([
      'mission m2 description copies "Jason waits at the old dock for Cal"',
    ]);
  });

  it("compares a mission only with its own lines and skips ones without a description", () => {
    const data = parseCurated(fixtureRaw());
    expect(
      descriptionNearCopies(data, { m1: ["An opening job."], m3: ["x"] }),
    ).toEqual([]);
  });
});

describe("missionSearchTextLeaks (ADR 0020, amended 2026-12-04)", () => {
  // Read at the mission's own position: m2 (order 2) may name what is visible
  // by m2 (Region One m1, Place p1 m1, Set s3 m2, First Chapter) and no more.
  const leaksOf = (edit: (raw: FixtureRaw) => void) => {
    const raw = fixtureRaw();
    edit(raw);
    return missionSearchTextLeaks(parseCurated(raw));
  };
  const nameM2 = (text: string) => (r: FixtureRaw) =>
    (r.missions.missions[1].aliases = [text]);

  it("is empty for the fixture", () => {
    expect(leaksOf(() => {})).toEqual([]);
  });

  it.each([
    ["a later main mission", "Mission m3 again", "mission m3"],
    ["a mission of a later chapter", "Mission m5 again", "mission m5"],
    ["an optional mission that opens later", "Optional o4", "optional o4"],
    [
      "a chapter not yet reached",
      "Second Chapter run",
      "chapter second-chapter",
    ],
    ["an area not yet visible", "Out in Region Two", "area r2"],
    ["an item not yet visible", "Item d hunt", "item d"],
    ["a POI not yet visible", "Place p2 visit", "poi p2"],
    ["a trophy not yet visible", "Trophy tr2 chase", "trophy tr2"],
  ])("flags an alias naming %s", (_name, text, named) => {
    expect(leaksOf(nameM2(text))).toContain(`mission m2 names ${named}`);
  });

  it("flags a description naming what is hidden at the mission, not only at the first one", () => {
    expect(
      leaksOf(
        (r) => (r.missions.missions[1].description = "Before Mission m3."),
      ),
    ).toContain("mission m2 names mission m3");
  });

  it("flags a later mission named by one of its aliases", () => {
    expect(
      leaksOf((r) => {
        r.missions.missions[2].aliases = ["The Late Job"];
        nameM2("Skip the Late Job")(r);
      }),
    ).toContain("mission m2 names mission m3");
  });

  // Title words (ADR 0002, amended 2026-12-20): m3 is "Crosstown Traffic" and
  // o4 (opens at m5) "Midnight Harbour Swim".
  it.each([
    ["a later main mission", "Skip Crosstown", "mission m3"],
    ["an optional mission that opens later", "By the harbour", "optional o4"],
  ])("flags an alias naming a title word of %s", (_name, text, named) => {
    expect(
      leaksOf((r) => {
        r.missions.missions[2].title = "Crosstown Traffic";
        r.missions.missions[2].title_words = ["Crosstown"];
        r.missions.missions[11].title = "Midnight Harbour Swim";
        r.missions.missions[11].title_words = ["Harbour"];
        nameM2(text)(r);
      }),
    ).toContain(`mission m2 names ${named}`);
  });

  it("allows an alias naming the title word of its own mission", () => {
    expect(
      leaksOf((r) => {
        r.missions.missions[1].title = "Crosstown Traffic";
        r.missions.missions[1].title_words = ["Crosstown"];
        nameM2("Crosstown again")(r);
      }),
    ).toEqual([]);
  });

  it.each([
    ["its own title", "Mission m2 again"],
    ["an earlier mission", "Mission m1 again"],
    ["its own chapter, already started", "First Chapter run"],
    ["an area, POI and set visible by then", "Region One, Place p1 and Set s3"],
    ["a title only as part of a longer word", "Mission m33 and Mission m5x"],
  ])("allows an alias naming %s", (_name, text) => {
    expect(leaksOf(nameM2(text))).toEqual([]);
  });

  it("allows an alias naming a trophy once the mission after which it shows is reached", () => {
    // Trophy tr2 is visible after m3.
    expect(
      leaksOf((r) => (r.missions.missions[2].aliases = ["Trophy tr2 chase"])),
    ).toEqual([]);
  });
});
