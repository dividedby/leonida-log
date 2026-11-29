import { describe, expect, it } from "vitest";
import { parseCurated } from "./curated";
import { fixtureRaw, type FixtureRaw } from "./test-fixtures/curated";
import { trainingMissionTitleLeaks } from "./training-text";

// Missions m1..m8 are titled "Mission m1" ...; optionals "Optional o1" ...: o3
// opens at order 2, o4 at 5. Training entries: the rules, p1 and ch1 at m1, p2
// at m5, ch2 at m6.
describe("trainingMissionTitleLeaks", () => {
  it("is empty for the fixture", () => {
    expect(trainingMissionTitleLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  const leaking: {
    name: string;
    edit: (raw: FixtureRaw) => void;
    leak: string;
  }[] = [
    {
      name: "a rule line naming a later mission",
      edit: (r) => (r.training.rules[0].line = "Lift after Mission m3."),
      leak: "training rule Strength names mission m3",
    },
    {
      name: "a place name naming a later mission",
      edit: (r) => (r.training.places[0].name = "Gym from Mission m5"),
      leak: "training place p1 names mission m5",
    },
    {
      name: "a place fee naming a later mission",
      edit: (r) => (r.training.places[0].fee = "$5 after Mission m2"),
      leak: "training place p1 names mission m2",
    },
    {
      name: "a challenge title naming a later mission",
      edit: (r) => (r.training.challenges[0].title = "Mission m8 sprint"),
      leak: "training challenge ch1 names mission m8",
    },
    {
      name: "a challenge requirement naming a later mission",
      edit: (r) =>
        (r.training.challenges[0].requirement =
          "Only once Mission m2 is done."),
      leak: "training challenge ch1 names mission m2",
    },
    {
      name: "a challenge naming a later optional mission",
      edit: (r) =>
        (r.training.challenges[0].requirement = "Try it with Optional o3."),
      leak: "training challenge ch1 names optional o3",
    },
  ];

  it.each(leaking)("flags $name", ({ edit, leak }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(trainingMissionTitleLeaks(parseCurated(raw))).toContain(leak);
  });

  it.each([
    {
      name: "the entry's own visibility mission",
      edit: (r: FixtureRaw) =>
        (r.training.places[1].name = "Gym from Mission m5"),
    },
    {
      name: "an earlier mission",
      edit: (r: FixtureRaw) =>
        (r.training.challenges[1].requirement = "Done Mission m4 already."),
    },
    {
      name: "an optional mission open by then",
      edit: (r: FixtureRaw) =>
        (r.training.challenges[1].requirement = "Try it with Optional o4."),
    },
    {
      name: "a title only as part of a longer word",
      edit: (r: FixtureRaw) =>
        (r.training.challenges[0].requirement = "Mission m22 and Mission m5x."),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(trainingMissionTitleLeaks(parseCurated(raw))).toEqual([]);
  });
});
