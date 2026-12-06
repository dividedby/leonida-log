import { describe, expect, it } from "vitest";
import { parseCurated } from "./curated";
import {
  collectibleChapterNameLeaks,
  collectibleMissionTitleLeaks,
  collectibleTrophyNameLeaks,
} from "./collectible-text";
import { fixtureRaw, type FixtureRaw } from "./test-fixtures/curated";

// Sets s1 and s2 show at m1, s3 at m2, s4 at m5, s6 at m6, s5 at m7. Missions
// are "Mission m1" ...; o3 opens at order 2, o4 at 5. Chapters "First Chapter"
// (m1) and "Second Chapter" (m5). Trophies: tr1 at m1, tr2 at m3, tr3 "Second
// Chapter" at m5, tr4 at m7.
describe("collectibleMissionTitleLeaks", () => {
  it("is empty for the fixture", () => {
    expect(collectibleMissionTitleLeaks(parseCurated(fixtureRaw()))).toEqual(
      [],
    );
  });

  it.each([
    {
      name: "a name naming a later mission",
      edit: (r: FixtureRaw) =>
        (r.collectibles.sets[0].name = "Survive Mission m3"),
      leak: "set s1 names mission m3",
    },
    {
      name: "a name naming a later optional mission",
      edit: (r: FixtureRaw) =>
        (r.collectibles.sets[2].name = "Optional o4 hunt"),
      leak: "set s3 names optional o4",
    },
  ])("flags $name", ({ edit, leak }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(collectibleMissionTitleLeaks(parseCurated(raw))).toContain(leak);
  });

  it.each([
    {
      name: "the mission the set unlocks after",
      edit: (r: FixtureRaw) =>
        (r.collectibles.sets[0].name = "After Mission m1"),
    },
    {
      name: "an earlier mission and an optional mission open by then",
      edit: (r: FixtureRaw) =>
        (r.collectibles.sets[4].name = "Mission m4 with Optional o4"),
    },
    {
      name: "a title only as part of a longer word",
      edit: (r: FixtureRaw) =>
        (r.collectibles.sets[0].name = "Mission m22 and Mission m5x"),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(collectibleMissionTitleLeaks(parseCurated(raw))).toEqual([]);
  });
});

describe("collectibleChapterNameLeaks", () => {
  it("is empty for the fixture", () => {
    expect(collectibleChapterNameLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  it("flags a name naming a chapter before it starts, in any case", () => {
    const raw = fixtureRaw();
    raw.collectibles.sets[0].name = "second chapter sets";
    expect(collectibleChapterNameLeaks(parseCurated(raw))).toContain(
      "set s1 names chapter second-chapter",
    );
  });

  it("flags a unit naming a chapter before it starts, as it does a name", () => {
    const raw = fixtureRaw();
    raw.collectibles.sets[0].unit = "second chapter";
    expect(collectibleChapterNameLeaks(parseCurated(raw))).toContain(
      "set s1 names chapter second-chapter",
    );
  });

  it.each([
    {
      name: "a chapter once it starts",
      edit: (r: FixtureRaw) =>
        (r.collectibles.sets[3].name = "Second Chapter sets"),
    },
    {
      name: "the first chapter from the start",
      edit: (r: FixtureRaw) =>
        (r.collectibles.sets[0].name = "First Chapter sets"),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(collectibleChapterNameLeaks(parseCurated(raw))).toEqual([]);
  });
});

describe("collectibleTrophyNameLeaks", () => {
  it("is empty for the fixture", () => {
    expect(collectibleTrophyNameLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  it.each([
    {
      name: "a trophy that shows later than the set",
      edit: (r: FixtureRaw) =>
        (r.collectibles.sets[0].name = "Trophy tr2 sets"),
      leak: "set s1 names trophy tr2",
    },
    {
      name: "the set's own trophy when it shows later than the set",
      // s3 shows at m2 and its trophy tr2 at m3.
      edit: (r: FixtureRaw) => (r.collectibles.sets[2].name = "Trophy tr2 set"),
      leak: "set s3 names trophy tr2",
    },
    {
      name: "a trophy in another case",
      edit: (r: FixtureRaw) =>
        (r.collectibles.sets[1].name = "TROPHY TR4, again"),
      leak: "set s2 names trophy tr4",
    },
  ])("flags $name", ({ edit, leak }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(collectibleTrophyNameLeaks(parseCurated(raw))).toContain(leak);
  });

  it.each([
    {
      name: "a trophy already visible at the set's mission",
      edit: (r: FixtureRaw) =>
        (r.collectibles.sets[3].name = "Trophy tr2 sets"),
    },
    {
      name: "the set's own trophy visible at the set's mission",
      edit: (r: FixtureRaw) =>
        (r.collectibles.sets[0].name = "Trophy tr1 sets"),
    },
    {
      name: "a trophy name only as part of a longer word",
      edit: (r: FixtureRaw) =>
        (r.collectibles.sets[0].name = "Trophy tr22 and Trophy tr4x"),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(collectibleTrophyNameLeaks(parseCurated(raw))).toEqual([]);
  });
});
