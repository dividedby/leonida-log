import { describe, expect, it } from "vitest";
import { parseCurated } from "./curated";
import { descriptionLeaks, descriptionNearCopies } from "./description-text";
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
