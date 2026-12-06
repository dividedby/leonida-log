import { describe, expect, it } from "vitest";
import {
  areaName,
  areaPath,
  areaTag,
  closesIn,
  countdownLabel,
  gateAt as gateStoodOn,
  gateOptionals,
  isAreaVisible,
  isMissionReached,
  isPoiMarkable,
  isPoiVisible,
  isTickable,
  isTrainingVisible,
  isTrophyVisible,
  isVisible,
  lockedSummary,
  missionTitle,
  missionsInChapter,
  nextGate,
  nextMission,
  pickerChapters,
  safeToLeave,
  trainingLocked,
  trophiesLocked,
} from "./gates";
import { DISCOVERY_KINDS, parseCurated } from "./curated";
import { loadCurated } from "./curated-load";
import {
  fixtureData,
  fixtureRaw,
  groupMissions,
} from "./test-fixtures/curated";
import { treeData } from "./test-fixtures/tree";

const data = fixtureData();
const realData = loadCurated();

function itemById(id: string) {
  const found = data.items.find((i) => i.id === id);
  if (!found) throw new Error(`no fixture item ${id}`);
  return found;
}

function gateAt(mission: string) {
  const found = data.gates.find((g) => g.mission === mission);
  if (!found) throw new Error(`no fixture gate ${mission}`);
  return found;
}

describe("isVisible", () => {
  // item "b" becomes visible at m2
  it.each([
    { current: "m1", expected: false },
    { current: "m2", expected: true },
    { current: "m3", expected: true },
    { current: "m8", expected: true },
  ])(
    "item visible after m2, current $current -> $expected",
    ({ current, expected }) => {
      expect(isVisible(data, itemById("b"), current)).toBe(expected);
    },
  );

  it("throws on an unknown current mission", () => {
    expect(() => isVisible(data, itemById("b"), "nope")).toThrow(/nope/);
  });
});

describe("isMissionReached", () => {
  const mission = (slug: string) => data.missions.find((m) => m.slug === slug)!;

  it.each([
    { slug: "m3", current: "m2", expected: false },
    { slug: "m3", current: "m3", expected: true },
    { slug: "m3", current: "m4", expected: true },
    { slug: "m5", current: "m4", expected: false },
    { slug: "m1", current: "m8", expected: true },
  ])(
    "mission $slug at current $current -> $expected",
    ({ slug, current, expected }) => {
      expect(isMissionReached(data, mission(slug), current)).toBe(expected);
    },
  );

  it("does not reach a later member of the current mission's parallel group", () => {
    const raw = fixtureRaw();
    groupMissions(raw, "g1", ["m5", "m6"]);
    const grouped = parseCurated(raw);
    const m6 = grouped.missions.find((m) => m.slug === "m6")!;
    expect(isMissionReached(grouped, m6, "m5")).toBe(false);
    expect(isMissionReached(grouped, m6, "m6")).toBe(true);
  });

  it("throws on an unknown current mission", () => {
    expect(() => isMissionReached(data, mission("m1"), "nope")).toThrow(/nope/);
  });
});

describe("isTickable", () => {
  // a opens m1, d opens m5; optionals o3 opens m2, o4 opens m5
  it.each([
    { id: "a", current: "m1", expected: true },
    { id: "d", current: "m4", expected: false },
    { id: "d", current: "m5", expected: true },
    { id: "o3", current: "m1", expected: false },
    { id: "o3", current: "m2", expected: true },
    { id: "o4", current: "m4", expected: false },
    { id: "o4", current: "m8", expected: true },
    { id: "nope", current: "m8", expected: false },
    // challenge ch1 opens m1; ch2 opens m6 (area d1, also m6)
    { id: "ch1", current: "m1", expected: true },
    { id: "ch2", current: "m5", expected: false },
    { id: "ch2", current: "m6", expected: true },
    // a place or a rule is never ticked
    { id: "p1", current: "m8", expected: false },
    // trophy tr1 opens m1, tr2 m3, tr3 m5
    { id: "tr1", current: "m1", expected: true },
    { id: "tr2", current: "m2", expected: false },
    { id: "tr2", current: "m3", expected: true },
    { id: "tr3", current: "m4", expected: false },
    { id: "tr3", current: "m8", expected: true },
  ])("$id at $current -> $expected", ({ id, current, expected }) => {
    expect(isTickable(data, id, current)).toBe(expected);
  });

  it("refuses a challenge whose area is hidden, though its mission is reached", () => {
    const placed = structuredClone(data);
    const ch1 = placed.training.challenges.find((c) => c.id === "ch1");
    if (!ch1) throw new Error("no fixture challenge ch1");
    ch1.area = "d1";
    expect(isTickable(placed, "ch1", "m5")).toBe(false);
    expect(isTickable(placed, "ch1", "m6")).toBe(true);
  });
});

describe("isTrophyVisible and trophiesLocked", () => {
  const trophy = (id: string) => {
    const found = data.trophies.find((t) => t.id === id);
    if (!found) throw new Error(`no fixture trophy ${id}`);
    return found;
  };

  it.each([
    { id: "tr2", current: "m2", expected: false },
    { id: "tr2", current: "m3", expected: true },
    { id: "tr2", current: "m8", expected: true },
  ])("$id at $current -> $expected", ({ id, current, expected }) => {
    expect(isTrophyVisible(data, trophy(id), current)).toBe(expected);
  });

  it.each([
    // tr2 opens m3, tr3 m5, tr4 m7
    { current: "m1", count: 3, unlockMission: "m3" },
    { current: "m3", count: 2, unlockMission: "m5" },
    { current: "m8", count: 0, unlockMission: null },
  ])(
    "counts the hidden trophies at $current",
    ({ current, count, unlockMission }) => {
      expect(trophiesLocked(data, data.trophies, current)).toEqual({
        count,
        unlockMission,
      });
    },
  );

  it("throws on an optional current mission", () => {
    expect(() => isTrophyVisible(data, trophy("tr1"), "o1")).toThrow(/o1/);
  });
});

describe("isTrainingVisible", () => {
  it.each([
    { name: "before its mission", current: "m4", expected: false },
    { name: "at its mission", current: "m5", expected: true },
    { name: "after its mission", current: "m8", expected: true },
  ])("place p2 (m5, area r2) $name", ({ current, expected }) => {
    const p2 = data.pois.find((p) => p.id === "p2");
    if (!p2) throw new Error("no fixture place p2");
    expect(isTrainingVisible(data, p2, current)).toBe(expected);
  });

  it("needs a visible area as well as a reached mission", () => {
    const entry = { visible_after_mission: "m1", area: "d1" };
    expect(isTrainingVisible(data, entry, "m5")).toBe(false);
    expect(isTrainingVisible(data, entry, "m6")).toBe(true);
  });

  it("treats an unknown area as hidden", () => {
    const entry = { visible_after_mission: "m1", area: "nowhere" };
    expect(isTrainingVisible(data, entry, "m8")).toBe(false);
  });

  it("throws on an unknown current mission", () => {
    expect(() =>
      isTrainingVisible(data, { visible_after_mission: "m1" }, "nope"),
    ).toThrow(/nope/);
  });
});

describe("trainingLocked", () => {
  const entries = [
    { visible_after_mission: "m1" },
    { visible_after_mission: "m6", area: "r2" },
    { visible_after_mission: "m3" },
    { visible_after_mission: "m3" },
  ];

  it.each([
    { current: "m1", count: 3, unlockMission: "m3" },
    { current: "m3", count: 1, unlockMission: "m6" },
    { current: "m6", count: 0, unlockMission: null },
  ])(
    "counts the hidden entries at $current and names the earliest unlock",
    ({ current, count, unlockMission }) => {
      expect(trainingLocked(data, entries, current)).toEqual({
        count,
        unlockMission,
      });
    },
  );

  it("unlocks at the later of the entry's mission and its area's", () => {
    const entry = { visible_after_mission: "m1", area: "d1" };
    expect(trainingLocked(data, [entry], "m2")).toEqual({
      count: 1,
      unlockMission: "m6",
    });
  });
});

describe("nextGate", () => {
  it.each([
    { name: "before the first gate", current: "m1", expected: "m3" },
    { name: "on the gate (not yet passed)", current: "m3", expected: "m3" },
    { name: "after the first gate", current: "m4", expected: "m7" },
    { name: "on the last gate", current: "m7", expected: "m7" },
    { name: "after the last gate", current: "m8", expected: null },
  ])("$name", ({ current, expected }) => {
    expect(nextGate(data, current)?.mission ?? null).toBe(expected);
  });

  it("carries the gate's mission number", () => {
    expect(nextGate(data, "m1")?.order).toBe(3);
  });

  it("throws on an unknown current mission", () => {
    expect(() => nextGate(data, "nope")).toThrow(/nope/);
  });
});

describe("nextMission", () => {
  it.each([
    { name: "first", current: "m1", expected: "m2" },
    { name: "middle", current: "m3", expected: "m4" },
    { name: "across a chapter", current: "m4", expected: "m5" },
    { name: "last", current: "m8", expected: null },
  ])("$name", ({ current, expected }) => {
    expect(nextMission(data, current)).toBe(expected);
  });

  it("throws on an unknown or optional current mission", () => {
    expect(() => nextMission(data, "nope")).toThrow(/nope/);
    expect(() => nextMission(data, "o1")).toThrow(/o1/);
  });
});

describe("gateAt", () => {
  it.each([
    { name: "on a gate", current: "m3", expected: "m3" },
    { name: "on the last gate", current: "m7", expected: "m7" },
    { name: "before a gate", current: "m2", expected: null },
    { name: "after a gate", current: "m4", expected: null },
    { name: "after the last gate", current: "m8", expected: null },
  ])("$name", ({ current, expected }) => {
    expect(gateStoodOn(data, current)?.mission ?? null).toBe(expected);
  });

  it("throws on an unknown current mission", () => {
    expect(() => gateStoodOn(data, "nope")).toThrow(/nope/);
  });
});

describe("lockedSummary", () => {
  // gate m3 items: a (m1), b (m2), c (m3); gate m7 items: d (m5), e (m7)
  it.each([
    { gate: "m3", current: "m1", count: 2, unlock: "m2" },
    { gate: "m3", current: "m2", count: 1, unlock: "m3" },
    { gate: "m3", current: "m3", count: 0, unlock: null },
    { gate: "m3", current: "m8", count: 0, unlock: null },
    // o3 (opens at m2, closes at gate m7) is hidden at m1 and counts
    { gate: "m7", current: "m1", count: 3, unlock: "m2" },
    { gate: "m7", current: "m2", count: 2, unlock: "m5" },
    { gate: "m7", current: "m5", count: 1, unlock: "m7" },
    { gate: "m7", current: "m7", count: 0, unlock: null },
  ])(
    "gate $gate at $current -> $count locked",
    ({ gate, current, count, unlock }) => {
      expect(lockedSummary(data, gateAt(gate), current)).toEqual({
        count,
        unlockMission: unlock,
      });
    },
  );

  it("names the main anchor of an unopened optional, never the optional", () => {
    const raw = fixtureRaw();
    raw.missions.missions[10].opens_after = "o4"; // o3 now opens via o4, anchored at m5
    const chained = parseCurated(raw);
    const gate = chained.gates.find((g) => g.mission === "m7");
    if (!gate) throw new Error("no gate m7");
    expect(lockedSummary(chained, gate, "m1")).toEqual({
      count: 3,
      unlockMission: "m5",
    });
  });

  it("throws on an unknown current mission", () => {
    expect(() => lockedSummary(data, gateAt("m3"), "nope")).toThrow(/nope/);
  });
});

describe("closesIn", () => {
  it.each([
    {
      name: "two missions later",
      current: "m1",
      closesAt: "m3",
      expected: { state: "open", missions: 2 },
    },
    {
      name: "one mission later",
      current: "m2",
      closesAt: "m3",
      expected: { state: "open", missions: 1 },
    },
    {
      name: "standing on it",
      current: "m3",
      closesAt: "m3",
      expected: { state: "closed" },
    },
    {
      name: "already past",
      current: "m5",
      closesAt: "m3",
      expected: { state: "closed" },
    },
    {
      name: "never closes",
      current: "m1",
      closesAt: "never",
      expected: { state: "never" },
    },
  ])("$name", ({ current, closesAt, expected }) => {
    expect(closesIn(data, current, closesAt)).toEqual(expected);
  });

  it("counts down to a gate mission the same way", () => {
    expect(closesIn(data, "m1", gateAt("m7").mission)).toEqual({
      state: "open",
      missions: 6,
    });
  });

  it.each([
    {
      name: "unknown closing mission",
      current: "m1",
      closesAt: "nope",
      slug: "nope",
    },
    {
      name: "unknown current mission",
      current: "nope",
      closesAt: "m3",
      slug: "nope",
    },
    {
      name: "unknown current with never",
      current: "nope",
      closesAt: "never",
      slug: "nope",
    },
    {
      name: "optional as closing mission",
      current: "m1",
      closesAt: "o1",
      slug: "o1",
    },
    {
      name: "optional as current mission",
      current: "o1",
      closesAt: "m3",
      slug: "o1",
    },
  ])("throws on $name", ({ current, closesAt, slug }) => {
    expect(() => closesIn(data, current, closesAt)).toThrow(slug);
  });
});

describe("countdownLabel", () => {
  it.each([
    {
      name: "open 3",
      countdown: { state: "open", missions: 3 },
      label: "Closes in 3 missions",
    },
    {
      name: "open 2",
      countdown: { state: "open", missions: 2 },
      label: "Closes in 2 missions",
    },
    {
      name: "open 1",
      countdown: { state: "open", missions: 1 },
      label: "Do this before your next story mission",
    },
    { name: "closed", countdown: { state: "closed" }, label: null },
    { name: "never", countdown: { state: "never" }, label: null },
  ] as const)("$name", ({ countdown, label }) => {
    expect(countdownLabel(countdown)).toBe(label);
  });
});

describe("gateOptionals", () => {
  function forGate(d: typeof data, gate: string, current: string) {
    const g = d.gates.find((x) => x.mission === gate);
    if (!g) throw new Error(`no gate ${gate}`);
    return gateOptionals(d, g, current).map((r) => [
      r.mission.slug,
      r.countdown.missions,
    ]);
  }

  // o1, o2 close at gate m3 (open from m1); o3 closes at gate m7 (opens m2)
  it.each([
    {
      gate: "m3",
      current: "m1",
      rows: [
        ["o1", 2],
        ["o2", 2],
      ],
    },
    {
      gate: "m3",
      current: "m2",
      rows: [
        ["o1", 1],
        ["o2", 1],
      ],
    },
    { gate: "m3", current: "m3", rows: [] }, // closed: standing on the closing mission
    { gate: "m3", current: "m6", rows: [] },
    { gate: "m7", current: "m1", rows: [] }, // o3 not opened yet
    { gate: "m7", current: "m2", rows: [["o3", 5]] },
    { gate: "m7", current: "m6", rows: [["o3", 1]] },
    { gate: "m7", current: "m7", rows: [] },
  ])("gate $gate at $current", ({ gate, current, rows }) => {
    expect(forGate(data, gate, current)).toEqual(rows);
  });

  it("binds a mission that closes before a gate to the first gate at or after it", () => {
    const raw = fixtureRaw();
    raw.missions.missions[10].closes_at = "m5"; // o3 closes between the gates
    const early = parseCurated(raw);
    expect(forGate(early, "m7", "m2")).toEqual([["o3", 3]]);
    expect(forGate(early, "m3", "m2")).toEqual([
      ["o1", 1],
      ["o2", 1],
    ]);
  });

  it("sorts by urgency, most urgent first", () => {
    const raw = fixtureRaw();
    raw.missions.missions.push({
      ...raw.missions.missions[10],
      slug: "o5",
      opens_after: "m1",
      closes_at: "m6",
    });
    expect(forGate(parseCurated(raw), "m7", "m2")).toEqual([
      ["o5", 4],
      ["o3", 5],
    ]);
  });

  it("never lists a mission that never closes", () => {
    for (const current of ["m1", "m5", "m8"]) {
      for (const g of data.gates) {
        const slugs = gateOptionals(data, g, current).map(
          (r) => r.mission.slug,
        );
        expect(slugs).not.toContain("o4");
      }
    }
  });
});

describe("safeToLeave", () => {
  it.each([
    { current: "m1", slugs: [] },
    { current: "m4", slugs: [] },
    { current: "m5", slugs: ["o4"] },
    { current: "m8", slugs: ["o4"] },
  ])("at $current", ({ current, slugs }) => {
    expect(safeToLeave(data, current).map((o) => o.slug)).toEqual(slugs);
  });
});

describe("the current mission is always a main mission", () => {
  it.each([
    ["isVisible", () => isVisible(data, itemById("b"), "o1")],
    ["nextGate", () => nextGate(data, "o1")],
    ["lockedSummary", () => lockedSummary(data, gateAt("m3"), "o1")],
    ["pickerChapters", () => pickerChapters(data, "o1")],
    ["safeToLeave", () => safeToLeave(data, "o1")],
    ["gateOptionals", () => gateOptionals(data, gateAt("m3"), "o1")],
  ])("%s throws on an optional slug", (_name, run) => {
    expect(run).toThrow(/o1/);
  });

  it("the picker lists no optional missions", () => {
    const listed = data.chapters.flatMap((c) =>
      missionsInChapter(data, c.slug).map((m) => m.slug),
    );
    expect(listed).toEqual(["m1", "m2", "m3", "m4", "m5", "m6", "m7", "m8"]);
  });
});

describe("missionsInChapter", () => {
  it("lists one chapter's missions in order with chapter-local numbers", () => {
    expect(
      missionsInChapter(data, "second-chapter").map((m) => [
        m.slug,
        m.order,
        m.number,
        m.title,
      ]),
    ).toEqual([
      ["m5", 5, 1, "Mission m5"],
      ["m6", 6, 2, "Mission m6"],
      ["m7", 7, 3, "Mission m7"],
      ["m8", 8, 4, "Mission m8"],
    ]);
  });

  it("carries each description and the position in its parallel group, never the group's slug", () => {
    const raw = fixtureRaw();
    groupMissions(raw, "g1", ["m5", "m6"]);
    const rows = missionsInChapter(parseCurated(raw), "second-chapter");
    expect(rows.map((m) => [m.description, m.group])).toEqual([
      [null, { first: true, last: false }],
      ["A job in Region One.", { first: false, last: true }],
      [null, null],
      [null, null],
    ]);
    expect(JSON.stringify(rows)).not.toContain("g1");
  });

  it.each([
    {
      name: "the first, middle and last of a group",
      groups: ["a", "a", "a", null],
      expected: [
        { first: true, last: false },
        { first: false, last: false },
        { first: false, last: true },
        null,
      ],
    },
    {
      name: "a group that follows another",
      groups: ["a", "a", "b", "b"],
      expected: [
        { first: true, last: false },
        { first: false, last: true },
        { first: true, last: false },
        { first: false, last: true },
      ],
    },
  ])("marks $name", ({ groups, expected }) => {
    const grouped = {
      ...data,
      missions: data.missions.map((m, i) => ({
        ...m,
        parallelGroup: groups[i] ?? null,
      })),
    };
    expect(
      missionsInChapter(grouped, "first-chapter").map((m) => m.group),
    ).toEqual(expected);
  });

  it("includes no other chapter", () => {
    const slugs = missionsInChapter(data, "first-chapter").map((m) => m.slug);
    expect(slugs).toEqual(["m1", "m2", "m3", "m4"]);
  });

  it("throws on an unknown chapter", () => {
    expect(() => missionsInChapter(data, "nope")).toThrow(/nope/);
  });
});

describe("missionTitle", () => {
  it("looks up one mission's title", () => {
    expect(missionTitle(data, "m6")).toBe("Mission m6");
  });

  it("throws on an unknown mission", () => {
    expect(() => missionTitle(data, "nope")).toThrow(/nope/);
  });
});

describe("isAreaVisible", () => {
  const areaBySlug = (slug: string) => {
    const found = data.areas.find((a) => a.slug === slug);
    if (!found) throw new Error(`no fixture area ${slug}`);
    return found;
  };

  // r1 is visible from m1, r2 from m5, district d1 from m6
  it.each([
    { area: "r1", current: "m1", expected: true },
    { area: "r1", current: "m8", expected: true },
    { area: "r2", current: "m4", expected: false },
    { area: "r2", current: "m5", expected: true },
    { area: "d1", current: "m5", expected: false },
    { area: "d1", current: "m6", expected: true },
    { area: "d1", current: "m8", expected: true },
  ])(
    "area $area, current $current -> $expected",
    ({ area, current, expected }) => {
      expect(isAreaVisible(data, areaBySlug(area), current)).toBe(expected);
    },
  );

  it("throws on an unknown or optional current mission", () => {
    expect(() => isAreaVisible(data, areaBySlug("r1"), "nope")).toThrow(/nope/);
    expect(() => isAreaVisible(data, areaBySlug("r1"), "o1")).toThrow(/o1/);
  });
});

describe("areaName", () => {
  it("looks up one area's name", () => {
    expect(areaName(data, "r2")).toBe("Region Two");
  });

  it("throws on an unknown area", () => {
    expect(() => areaName(data, "nope")).toThrow(/nope/);
  });
});

describe("areaTag", () => {
  it("names a visible area", () => {
    expect(areaTag(data, "m5", "r2")).toEqual({
      slug: "r2",
      name: "Region Two",
    });
  });

  it.each([
    { name: "an area not yet visible", current: "m4", slug: "r2" },
    { name: "a district before it is visible", current: "m5", slug: "d1" },
    { name: "an unknown area", current: "m8", slug: "nope" },
  ])("is undefined for $name", ({ current, slug }) => {
    expect(areaTag(data, current, slug)).toBeUndefined();
  });

  it("throws on an unknown mission", () => {
    expect(() => areaTag(data, "nope", "r1")).toThrow(/nope/);
  });
});

describe("areaPath", () => {
  const tree = treeData();

  it.each([
    { current: "m1", slug: "c1", names: ["County One"] },
    { current: "m1", slug: "r1", names: ["Region One", "County One"] },
    {
      current: "m1",
      slug: "d2",
      names: ["District Two", "Region One", "County One"],
    },
    { current: "m3", slug: "d3", names: ["Town Three", "County One"] },
    {
      current: "m6",
      slug: "d1",
      names: ["District One", "Region Two", "County One"],
    },
  ])("walks $slug from the finest area to its county at $current", (c) => {
    const path = areaPath(tree, c.current, c.slug);
    expect(path?.map((t) => t.name)).toEqual(c.names);
    expect(path?.[0]).toEqual(areaTag(tree, c.current, c.slug));
    for (const tag of path ?? [])
      expect(Object.keys(tag).sort()).toEqual(["name", "slug"]);
  });

  it.each([
    { name: "an unknown area", current: "m8", slug: "nope" },
    { name: "an area not yet visible", current: "m4", slug: "r2" },
    { name: "a district before it is visible", current: "m2", slug: "d3" },
    {
      name: "a district hidden until a later mission",
      current: "m5",
      slug: "d1",
    },
  ])("is undefined for $name", ({ current, slug }) => {
    expect(areaPath(tree, current, slug)).toBeUndefined();
  });

  it("is undefined when a level in the middle is hidden, though the finest is visible", () => {
    const broken = structuredClone(tree);
    broken.areas.find((a) => a.slug === "r1")!.visible_after_mission = "m3";
    expect(areaTag(broken, "m1", "d2")).toBeDefined();
    expect(areaPath(broken, "m1", "d2")).toBeUndefined();
    expect(areaPath(broken, "m3", "d2")).toHaveLength(3);
  });

  it("is undefined when the county is hidden, though the rest is visible", () => {
    const broken = structuredClone(tree);
    broken.areas.find((a) => a.slug === "c1")!.visible_after_mission = "m2";
    expect(areaPath(broken, "m1", "r1")).toBeUndefined();
  });

  it("throws on an unknown mission", () => {
    expect(() => areaPath(tree, "nope", "r1")).toThrow(/nope/);
  });
});

describe("pickerChapters", () => {
  it.each([
    { name: "no current mission", current: null, names: [null, null] },
    {
      name: "mid first chapter",
      current: "m2",
      names: ["First Chapter", null],
    },
    {
      name: "last mission of first chapter",
      current: "m4",
      names: ["First Chapter", null],
    },
    {
      name: "first mission of second chapter",
      current: "m5",
      names: ["First Chapter", "Second Chapter"],
    },
  ])("$name", ({ current, names }) => {
    const chapters = pickerChapters(data, current);
    expect(chapters.map((c) => c.slug)).toEqual([
      "first-chapter",
      "second-chapter",
    ]);
    expect(chapters.map((c) => c.name)).toEqual(names);
  });

  it("throws on an unknown current mission", () => {
    expect(() => pickerChapters(data, "nope")).toThrow(/nope/);
  });
});

describe("isPoiVisible and isPoiMarkable", () => {
  const poi = (id: string) => {
    const found = data.pois.find((p) => p.id === id);
    if (!found) throw new Error(`no fixture POI ${id}`);
    return found;
  };

  it("hides a POI whose area is hidden, though its mission is reached", () => {
    const placed = structuredClone(data);
    const lm1 = placed.pois.find((p) => p.id === "lm1")!;
    lm1.area = "d1";
    expect(isPoiVisible(placed, lm1, "m5")).toBe(false);
    expect(isPoiVisible(placed, lm1, "m6")).toBe(true);
  });

  it("keeps a POI visible past its lost_at_mission: closed rows stay", () => {
    // ac1 shows from m2 and is lost at m4
    expect(isPoiVisible(data, poi("ac1"), "m3")).toBe(true);
    expect(isPoiVisible(data, poi("ac1"), "m8")).toBe(true);
  });

  it.each([
    ["fixture", data],
    ["real data", realData],
  ])(
    "lets a mark be written iff the POI is a visible discovery POI, and never an item, trophy or unknown id, every mission (%s)",
    (_name, d) => {
      const order = new Map(d.missions.map((m) => [m.slug, m.order]));
      // Written against orders directly, not the gate it checks.
      const shows = (p: (typeof d.pois)[number], at: number) => {
        const area = d.areas.find((a) => a.slug === p.area);
        return (
          order.get(p.visible_after_mission)! <= at &&
          area !== undefined &&
          order.get(area.visible_after_mission)! <= at
        );
      };
      const others = [
        ...d.items.map((i) => i.id),
        ...d.optionalMissions.map((o) => o.slug),
        ...d.trophies.map((t) => t.id),
        ...d.training.challenges.map((c) => c.id),
        ...d.collectibles.map((s) => s.id),
        ...d.missions.map((m) => m.slug),
        "orphan-poi",
        "",
      ];
      for (const mission of d.missions) {
        for (const p of d.pois) {
          const where = `${mission.slug} ${p.id}`;
          const visible = shows(p, mission.order);
          expect(isPoiVisible(d, p, mission.slug), where).toBe(visible);
          expect(isPoiMarkable(d, p.id, mission.slug), where).toBe(
            visible && (DISCOVERY_KINDS as readonly string[]).includes(p.kind),
          );
          expect(isTickable(d, p.id, mission.slug), where).toBe(false);
        }
        for (const id of others) {
          expect(
            isPoiMarkable(d, id, mission.slug),
            `${mission.slug} ${id}`,
          ).toBe(false);
        }
      }
    },
  );
});
