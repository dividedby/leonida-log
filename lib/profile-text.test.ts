import { describe, expect, it } from "vitest";
import { parseCurated } from "./curated";
import { areaTextLeaks } from "./area-text";
import { itemTitleLeaks } from "./item-text";
import {
  profileChapterNameLeaks,
  profileMissionTitleLeaks,
  profileTrophyNameLeaks,
} from "./profile-text";
import { fixtureRaw, type FixtureRaw } from "./test-fixtures/curated";

// Tiers (fixture, index: tier at mission): 0 Professional m1, 1 Hardened m1, 2
// Violent m3, 3 Psycho m3, 4 Irredeemable m7. Missions are "Mission m1" ...; o3
// opens at order 2, o4 at 5. Chapters "First Chapter" (m1) and "Second Chapter"
// (m5). Trophies: tr1 m1, tr2 m3, tr3 "Second Chapter" m5, tr4 m7. Items: a m1,
// b m2, c m3, d m5, e m7. Regions: r1 "Region One" m1, r2 "Region Two" m5.
describe("profileMissionTitleLeaks", () => {
  it("is empty for the fixture", () => {
    expect(profileMissionTitleLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  it.each([
    {
      name: "moves naming a later mission",
      edit: (r: FixtureRaw) =>
        (r.criminalProfile.tiers[0].moves = "Stay quiet until Mission m3."),
      leak: "profile profile-professional names mission m3",
    },
    {
      name: "effects naming a later mission",
      edit: (r: FixtureRaw) =>
        (r.criminalProfile.tiers[3].effects = "Seen after Mission m6."),
      leak: "profile profile-psycho names mission m6",
    },
    {
      name: "moves naming a later optional mission",
      edit: (r: FixtureRaw) =>
        (r.criminalProfile.tiers[1].moves = "Skip Optional o4."),
      leak: "profile profile-hardened names optional o4",
    },
  ])("flags $name", ({ edit, leak }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(profileMissionTitleLeaks(parseCurated(raw))).toContain(leak);
  });

  it.each([
    {
      name: "the mission the tier unlocks after, and an earlier one",
      edit: (r: FixtureRaw) =>
        (r.criminalProfile.tiers[4].moves = "After Mission m7 or Mission m2."),
    },
    {
      name: "an optional mission that opens by then",
      edit: (r: FixtureRaw) =>
        (r.criminalProfile.tiers[4].effects = "Optional o4 is open."),
    },
    {
      name: "a title only as part of a longer word",
      edit: (r: FixtureRaw) =>
        (r.criminalProfile.tiers[0].moves = "Mission m22 and Mission m5x."),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(profileMissionTitleLeaks(parseCurated(raw))).toEqual([]);
  });
});

describe("profileChapterNameLeaks", () => {
  it("is empty for the fixture", () => {
    expect(profileChapterNameLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  it("flags moves or effects naming a chapter before it starts, in any case", () => {
    const raw = fixtureRaw();
    raw.criminalProfile.tiers[0].moves = "second chapter calm";
    raw.criminalProfile.tiers[2].effects = "Seen in the SECOND CHAPTER.";
    expect(profileChapterNameLeaks(parseCurated(raw))).toEqual([
      "profile profile-professional names chapter second-chapter",
      "profile profile-violent names chapter second-chapter",
    ]);
  });

  it.each([
    {
      name: "a chapter once it starts",
      edit: (r: FixtureRaw) =>
        (r.criminalProfile.tiers[4].moves = "In the Second Chapter."),
    },
    {
      name: "the first chapter from the start",
      edit: (r: FixtureRaw) =>
        (r.criminalProfile.tiers[0].moves = "First Chapter basics."),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(profileChapterNameLeaks(parseCurated(raw))).toEqual([]);
  });
});

describe("profileTrophyNameLeaks", () => {
  it("is empty for the fixture", () => {
    expect(profileTrophyNameLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  it.each([
    {
      name: "moves naming a trophy that shows later",
      edit: (r: FixtureRaw) =>
        (r.criminalProfile.tiers[0].moves = "Earns Trophy tr2."),
      leak: "profile profile-professional names trophy tr2",
    },
    {
      name: "effects naming a trophy, in any case",
      edit: (r: FixtureRaw) =>
        (r.criminalProfile.tiers[2].effects = "TROPHY TR4 hunt."),
      leak: "profile profile-violent names trophy tr4",
    },
  ])("flags $name", ({ edit, leak }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(profileTrophyNameLeaks(parseCurated(raw))).toContain(leak);
  });

  it.each([
    {
      name: "a trophy already visible at the tier's mission",
      edit: (r: FixtureRaw) =>
        (r.criminalProfile.tiers[3].moves = "Earns Trophy tr2."),
    },
    {
      name: "a trophy name only as part of a longer word",
      edit: (r: FixtureRaw) =>
        (r.criminalProfile.tiers[0].moves = "Trophy tr22 and Trophy tr4x."),
    },
  ])("allows $name", ({ edit }) => {
    const raw = fixtureRaw();
    edit(raw);
    expect(profileTrophyNameLeaks(parseCurated(raw))).toEqual([]);
  });
});

describe("the item and area text rules over profile text", () => {
  it("are empty for the fixture", () => {
    const data = parseCurated(fixtureRaw());
    expect(
      itemTitleLeaks(data).filter((l) => l.startsWith("profile ")),
    ).toEqual([]);
    expect(areaTextLeaks(data).filter((l) => l.startsWith("profile "))).toEqual(
      [],
    );
  });

  it.each([
    {
      name: "moves naming an item that shows later",
      edit: (r: FixtureRaw) =>
        (r.criminalProfile.tiers[0].moves = "Steal Item d."),
      item: "profile profile-professional names item d",
    },
    {
      name: "effects naming an item that shows later",
      edit: (r: FixtureRaw) =>
        (r.criminalProfile.tiers[3].effects = "Carry Item e."),
      item: "profile profile-psycho names item e",
    },
    {
      name: "moves naming an area that shows later",
      edit: (r: FixtureRaw) =>
        (r.criminalProfile.tiers[1].moves = "Hide in Region Two."),
      area: "profile profile-hardened names Region Two",
    },
  ])("flag $name", ({ edit, item, area }) => {
    const raw = fixtureRaw();
    edit(raw);
    const data = parseCurated(raw);
    if (item) expect(itemTitleLeaks(data)).toContain(item);
    if (area) expect(areaTextLeaks(data)).toContain(area);
  });

  it("allow an item or area that shows by the tier's mission", () => {
    const raw = fixtureRaw();
    raw.criminalProfile.tiers[4].moves = "Item d, Item e and Region Two.";
    const data = parseCurated(raw);
    expect(
      itemTitleLeaks(data).filter((l) => l.startsWith("profile ")),
    ).toEqual([]);
    expect(areaTextLeaks(data).filter((l) => l.startsWith("profile "))).toEqual(
      [],
    );
  });
});
