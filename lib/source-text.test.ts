import { describe, expect, it } from "vitest";
import { parseCurated } from "./curated";
import { fixtureRaw, type FixtureRaw } from "./test-fixtures/curated";
import { sourceNameLeaks } from "./source-text";

describe("sourceNameLeaks", () => {
  it("is empty for the fixture, whose entries name an example guide only in `sources`", () => {
    expect(sourceNameLeaks(parseCurated(fixtureRaw()))).toEqual([]);
  });

  it("ignores a source or evidence note that names a site (never rendered)", () => {
    const raw = fixtureRaw();
    raw.itemFiles.m3.items[0].sources = [
      {
        url: "https://example.com",
        title: "PowerPyx guide",
        accessed: "2026-11-25",
      },
    ];
    raw.itemFiles.m3.items[0].evidence = {
      basis: "best-guess",
      note: "IGN and gtabase differ; KeenGamer says Chapter 2.",
    };
    expect(sourceNameLeaks(parseCurated(raw))).toEqual([]);
  });

  const leaking: {
    name: string;
    edit: (raw: FixtureRaw) => void;
    leak: string;
  }[] = [
    {
      name: "a site name in an item how_to",
      edit: (r) =>
        (r.itemFiles.m3.items[0].how_to = "Sell it, says Rock Paper Shotgun."),
      leak: "item a names Rock Paper Shotgun",
    },
    {
      name: "a site name in an item location",
      edit: (r) => (r.itemFiles.m3.items[0].location = "Near it (PowerPyx)."),
      leak: "item a names PowerPyx",
    },
    {
      name: "a site name in an item title",
      edit: (r) => (r.itemFiles.m3.items[0].title = "IGN's bonus"),
      leak: "item a names IGN",
    },
    {
      name: "a site name in an item alias",
      edit: (r) => (r.itemFiles.m3.items[0].aliases = ["The GTABase cache"]),
      leak: "item a names gtabase",
    },
    {
      name: "an attribution phrase",
      edit: (r) =>
        (r.itemFiles.m3.items[0].how_to = "Some guides list it twice."),
      leak: "item a says some guides",
    },
    {
      name: "a player report",
      edit: (r) =>
        (r.itemFiles.m3.items[0].how_to = "Players report the job vanishing."),
      leak: "item a says players report",
    },
    {
      name: "players who",
      edit: (r) =>
        (r.itemFiles.m3.items[0].how_to =
          "Players who skipped it got it later."),
      leak: "item a says players who",
    },
    {
      name: "a player who",
      edit: (r) =>
        (r.itemFiles.m3.items[0].how_to = "One player who skipped it lost it."),
      leak: "item a says player who",
    },
    {
      name: "according to",
      edit: (r) =>
        (r.itemFiles.m3.items[0].how_to =
          "It costs $5, according to a tester."),
      leak: "item a says according to",
    },
    {
      name: "footage",
      edit: (r) =>
        (r.itemFiles.m3.items[0].how_to = "Seen in a streamer's footage."),
      leak: "item a says footage",
    },
    {
      name: "a candidate site",
      edit: (r) => (r.itemFiles.m3.items[0].how_to = "As Gamersky lists it."),
      leak: "item a names gamersky",
    },
    {
      name: "a tier X site",
      edit: (r) =>
        (r.itemFiles.m3.items[0].how_to = "On gta6bugs it is Day 2."),
      leak: "item a names gta6bugs",
    },
    {
      name: "an optional mission note",
      edit: (r) =>
        (r.missions.missions[8].note = "KeenGamer says it closes early."),
      leak: "optional o1 names KeenGamer",
    },
    {
      name: "an optional mission alias",
      edit: (r) => (r.missions.missions[8].aliases = ["The Eurogamer job"]),
      leak: "optional o1 names Eurogamer",
    },
    {
      name: "a main mission title",
      edit: (r) => (r.missions.missions[7].title = "Polygon Heist"),
      leak: "mission m8 names Polygon",
    },
    {
      name: "a main mission description",
      edit: (r) =>
        (r.missions.missions[1].description = "A job, per IGN, to open."),
      leak: "mission m2 description names IGN",
    },
    {
      name: "a chapter title",
      edit: (r) => (r.missions.chapters[1].title = "Second Game8"),
      leak: "chapter second-chapter names Game8",
    },
    {
      name: "a gate lost entry",
      edit: (r) => (r.gates.gates[0].lost = ["Cash, according to GameSpot"]),
      leak: "gate m3 lost names GameSpot",
    },
    {
      name: "a training rule",
      edit: (r) => (r.training.rules[0].line = "PSNProfiles says it rises."),
      leak: "training rule Strength names PSNProfiles",
    },
    {
      name: "a POI description",
      edit: (r) => (r.pois.pois[7].description = "Spotted by VGC."),
      leak: "poi lm1 names VGC",
    },
    {
      name: "a trophy requirement",
      edit: (r) =>
        (r.trophies.trophies[0].requirement = "Per TrueAchievements, do it."),
      leak: "trophy tr1 names TrueAchievements",
    },
    {
      name: "a collectible set name",
      edit: (r) => (r.collectibles.sets[0].name = "Set from Beebom"),
      leak: "set s1 names Beebom",
    },
    {
      name: "a Romance stakes line",
      edit: (r) =>
        (r.romance.stakes.lines = [
          "Fine.",
          "VGC says neglect costs an ending.",
        ]),
      leak: "romance romance-stakes names VGC",
    },
    {
      name: "a Criminal profile effect",
      edit: (r) =>
        (r.criminalProfile.tiers[0].effects = "As Polygon puts it, nothing."),
      leak: "profile profile-professional names Polygon",
    },
  ];

  it.each(leaking)("flags $name", ({ edit, leak }) => {
    const raw = fixtureRaw();
    edit(raw);
    const found = sourceNameLeaks(parseCurated(raw));
    expect(found.some((l) => l.startsWith(leak))).toBe(true);
  });

  const plain: { name: string; text: string }[] = [
    { name: "Vice City", text: "Meet at Vice City." },
    {
      name: "a game word that contains a site name",
      text: "A signing inventory.",
    },
    {
      name: "a plain fact",
      text: "It pays $3,000 and can vanish from the map.",
    },
    { name: "players without a report", text: "Two players can share it." },
  ];

  it.each(plain)("does not flag $name", ({ text }) => {
    const raw = fixtureRaw();
    raw.itemFiles.m3.items[0].how_to = text;
    expect(sourceNameLeaks(parseCurated(raw))).toEqual([]);
  });
});
