import { describe, expect, it } from "vitest";
import { parseCurated } from "./curated";
import { areaTextLeaks } from "./area-text";
import { itemTitleLeaks } from "./item-text";
import {
  romanceChapterNameLeaks,
  romanceMissionTitleLeaks,
  romanceTrophyNameLeaks,
} from "./romance-text";
import { fixtureRaw, type FixtureRaw } from "./test-fixtures/curated";

// Romance entries (fixture): levels 1 to 4 (index 0 to 3, level 2 has no name)
// all at m1; raises 0 at m1 and 1 at m5; lower 0 at m1; the stakes block at m5
// before the m7 gate (its own title is the one later mission it may name).
// Missions are "Mission m1" ...; o3 opens at order 2, o4 at 5. Chapters "First
// Chapter" (m1) and "Second Chapter" (m5). Trophies: tr1 m1, tr2 m3, tr3
// "Second Chapter" m5, tr4 m7. Items: a m1, b m2, c m3, d m5, e m7. Regions:
// r1 "Region One" m1, r2 "Region Two" m5.
type Edit = (r: FixtureRaw) => void;

describe("romanceMissionTitleLeaks", () => {
  it("is empty for the fixture", () => {
    expect(romanceMissionTitleLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  it.each([
    {
      name: "a level summary naming a later mission",
      edit: (r: FixtureRaw) =>
        (r.romance.levels[0].summary = "Before Mission m3."),
      leak: "romance romance-level-1 names mission m3",
    },
    {
      name: "a level name naming a later mission",
      edit: (r: FixtureRaw) => (r.romance.levels[2].name = "Mission m4 mood"),
      leak: "romance romance-level-3 names mission m4",
    },
    {
      name: "a raise naming a later mission",
      edit: (r: FixtureRaw) =>
        (r.romance.raises[0].text = "Finish Mission m5 together."),
      leak: "romance romance-raise-1 names mission m5",
    },
    {
      name: "a lower naming a later optional mission",
      edit: (r: FixtureRaw) =>
        (r.romance.lowers[0].text = "Skip Optional o3 for days."),
      leak: "romance romance-lower-1 names optional o3",
    },
    {
      name: "a stakes line naming a mission later than the stakes gate",
      edit: (r: FixtureRaw) =>
        (r.romance.stakes.lines = ["Fine.", "The talk is after Mission m6."]),
      leak: "romance romance-stakes names mission m6",
    },
    {
      name: "the stakes naming a later mission than their own before_gate",
      edit: (r: FixtureRaw) =>
        (r.romance.stakes.lines = ["Mission m7 comes before Mission m8."]),
      leak: "romance romance-stakes names mission m8",
    },
    {
      name: "a level naming the stakes' before_gate (the exemption is the stakes' own)",
      edit: (r: FixtureRaw) =>
        (r.romance.levels[0].summary = "Before Mission m7."),
      leak: "romance romance-level-1 names mission m7",
    },
    {
      name: "a stakes line naming an optional mission that opens after the stakes gate",
      edit: (r: FixtureRaw) => {
        r.romance.stakes.visible_after_mission = "m4"; // o4 opens at m5
        r.romance.stakes.lines = ["Do Optional o4 first."];
      },
      leak: "romance romance-stakes names optional o4",
    },
  ])("flags $name", ({ edit, leak }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(romanceMissionTitleLeaks(parseCurated(raw))).toContain(leak);
  });

  it.each([
    {
      name: "the mission the stakes unlock after, and an earlier one",
      edit: (r: FixtureRaw) =>
        (r.romance.stakes.lines = ["After Mission m5 or Mission m2."]),
    },
    {
      name: "an optional mission that opens by then",
      edit: (r: FixtureRaw) =>
        (r.romance.stakes.lines = ["Optional o4 is open."]),
    },
    {
      name: "the stakes naming their own before_gate",
      edit: (r: FixtureRaw) =>
        (r.romance.stakes.lines = ["Right after Mission m7, they talk."]),
    },
    {
      name: "a title only as part of a longer word",
      edit: (r: FixtureRaw) =>
        (r.romance.levels[0].summary = "Mission m22 and Mission m5x."),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(romanceMissionTitleLeaks(parseCurated(raw))).toEqual([]);
  });
});

describe("romanceChapterNameLeaks", () => {
  it("is empty for the fixture", () => {
    expect(romanceChapterNameLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  it("flags a level, raise or stakes line naming a chapter before it starts, in any case", () => {
    const raw = fixtureRaw();
    raw.romance.levels[0].summary = "Seen in the SECOND CHAPTER.";
    raw.romance.raises[0].text = "second chapter dates";
    raw.romance.lowers[0].text = "Ignore her in Second Chapter.";
    expect(romanceChapterNameLeaks(parseCurated(raw))).toEqual([
      "romance romance-level-1 names chapter second-chapter",
      "romance romance-raise-1 names chapter second-chapter",
      "romance romance-lower-1 names chapter second-chapter",
    ]);
  });

  it.each([
    {
      name: "a chapter once it starts",
      edit: (r: FixtureRaw) =>
        (r.romance.stakes.lines = ["Happens in the Second Chapter."]),
    },
    {
      name: "the first chapter from the start",
      edit: (r: FixtureRaw) =>
        (r.romance.levels[0].summary = "First Chapter basics."),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(romanceChapterNameLeaks(parseCurated(raw))).toEqual([]);
  });
});

describe("romanceTrophyNameLeaks", () => {
  it("is empty for the fixture", () => {
    expect(romanceTrophyNameLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  it.each([
    {
      name: "a level naming a trophy that shows later",
      edit: (r: FixtureRaw) => (r.romance.levels[0].summary = "Trophy tr2."),
      leak: "romance romance-level-1 names trophy tr2",
    },
    {
      name: "a raise naming a trophy, in any case",
      edit: (r: FixtureRaw) => (r.romance.raises[0].text = "TROPHY TR4 hunt."),
      leak: "romance romance-raise-1 names trophy tr4",
    },
    {
      name: "the stakes naming a trophy that shows after the stakes",
      edit: (r: FixtureRaw) =>
        (r.romance.stakes.lines = ["Worth Trophy tr4 later."]),
      leak: "romance romance-stakes names trophy tr4",
    },
  ])("flags $name", ({ edit, leak }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(romanceTrophyNameLeaks(parseCurated(raw))).toContain(leak);
  });

  it.each([
    {
      name: "a trophy already visible at the entry's mission",
      edit: (r: FixtureRaw) =>
        (r.romance.stakes.lines = ["Worth Trophy tr2 already."]),
    },
    {
      name: "a trophy name only as part of a longer word",
      edit: (r: FixtureRaw) =>
        (r.romance.levels[0].summary = "Trophy tr22 and Trophy tr4x."),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(romanceTrophyNameLeaks(parseCurated(raw))).toEqual([]);
  });
});

describe("the item and area text rules over romance text", () => {
  it("are empty for the fixture", () => {
    const data = parseCurated(fixtureRaw());
    expect(
      itemTitleLeaks(data).filter((l) => l.startsWith("romance ")),
    ).toEqual([]);
    expect(areaTextLeaks(data).filter((l) => l.startsWith("romance "))).toEqual(
      [],
    );
  });

  const leaking: { name: string; edit: Edit; item?: string; area?: string }[] =
    [
      {
        name: "a level naming an item that shows later",
        edit: (r) => (r.romance.levels[1].summary = "Pick up Item d."),
        item: "romance romance-level-2 names item d",
      },
      {
        name: "a raise naming an item",
        edit: (r) => (r.romance.raises[0].text = "Find Item b first."),
        item: "romance romance-raise-1 names item b",
      },
      {
        name: "the stakes naming an item that shows after them",
        edit: (r) => (r.romance.stakes.lines = ["Keep Item e safe."]),
        item: "romance romance-stakes names item e",
      },
      {
        name: "a lower naming an area that shows later",
        edit: (r) => (r.romance.lowers[0].text = "Leave her in Region Two."),
        area: "romance romance-lower-1 names Region Two",
      },
      {
        name: "a level naming a district that shows later",
        edit: (r) => (r.romance.levels[0].summary = "Back in District One."),
        area: "romance romance-level-1 names District One",
      },
    ];

  it.each(leaking)("flag $name", ({ edit, item, area }) => {
    const raw = fixtureRaw();
    edit(raw);
    const data = parseCurated(raw);
    if (item) expect(itemTitleLeaks(data)).toContain(item);
    if (area) expect(areaTextLeaks(data)).toContain(area);
  });

  it("allow an item or area that shows by the entry's mission", () => {
    const raw = fixtureRaw();
    raw.romance.stakes.lines = ["Item d, Item a and Region Two are fine."];
    const data = parseCurated(raw);
    expect(
      itemTitleLeaks(data).filter((l) => l.startsWith("romance ")),
    ).toEqual([]);
    expect(areaTextLeaks(data).filter((l) => l.startsWith("romance "))).toEqual(
      [],
    );
  });
});
