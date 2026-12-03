import { describe, expect, it } from "vitest";
import {
  collectionsView,
  setPageView,
  type CollectionsView,
} from "./collections";
import { isSetComplete } from "./curated";
import { isSpotVisible, isTickable, lockedSpots, visibleSpots } from "./gates";
import { areaSpotGroups } from "./spots";
import { spotData } from "./test-fixtures/curated";
import { bannedAt, mixedChecked } from "./test-fixtures/hidden";

// Fixture spots (see addSpots): sp1 is complete (4 of 4 listed), sp2 partial
// (2 of 6), sp3 complete and itself hidden until m5.
//   sp1-01 m1 r1, sp1-02 m3 r1, sp1-03 m5 r2, sp1-04 m6 d1
//   sp2-01 m2 r1, sp2-02 m4 r1
//   sp3-01 m5 r2, sp3-02 m6 r2
const data = spotData();
const none = new Set<string>();
const set = (id: string) => data.collectibles.find((s) => s.id === id)!;

const rowOf = (view: CollectionsView, id: string) =>
  view.groups.flatMap((g) => g.rows).find((r) => r.id === id);

describe("isSetComplete", () => {
  it.each([
    ["sp1", true],
    ["sp2", false],
    ["s1", false],
  ])("%s: %s", (id, complete) => {
    expect(isSetComplete(set(id))).toBe(complete);
  });
});

describe("isSpotVisible and isTickable on a spot", () => {
  it.each([
    ["sp1-01", "m1", true],
    ["sp1-02", "m2", false],
    ["sp1-02", "m3", true],
    ["sp1-04", "m5", false],
    ["sp1-04", "m6", true],
    ["sp2-01", "m1", false],
    ["sp2-01", "m2", true],
    ["sp3-01", "m4", false],
    ["sp3-01", "m5", true],
    ["sp3-02", "m5", false],
    ["sp3-02", "m6", true],
    ["nope", "m8", false],
    // A set, an item and a mission id are not spots.
    ["sp1", "m8", false],
    ["a", "m8", false],
  ])("%s at %s: %s", (id, current, visible) => {
    expect(isSpotVisible(data, current, id)).toBe(visible);
    // A visible spot is tickable, and nothing else here is tickable by this rule.
    if (id.startsWith("sp") && id.includes("-")) {
      expect(isTickable(data, id, current)).toBe(visible);
    }
  });

  it("hides a spot whose own gate is reached while its set is not", () => {
    const clone = structuredClone(data);
    clone.collectibles.find(
      (s) => s.id === "sp3",
    )!.spots![0].visible_after_mission = "m1";
    expect(isSpotVisible(clone, "m4", "sp3-01")).toBe(false);
    expect(isTickable(clone, "sp3-01", "m4")).toBe(false);
  });

  it("hides a spot whose own gate is reached while its area is not", () => {
    const clone = structuredClone(data);
    clone.collectibles.find(
      (s) => s.id === "sp1",
    )!.spots![2].visible_after_mission = "m1";
    expect(isSpotVisible(clone, "m4", "sp1-03")).toBe(false);
    expect(isTickable(clone, "sp1-03", "m4")).toBe(false);
    expect(isTickable(clone, "sp1-03", "m5")).toBe(true);
  });
});

describe("visibleSpots and lockedSpots", () => {
  it("lists a visible set's visible spots in file order", () => {
    expect(visibleSpots(data, set("sp1"), "m3").map((s) => s.id)).toEqual([
      "sp1-01",
      "sp1-02",
    ]);
  });

  it("lists nothing for a hidden set", () => {
    expect(visibleSpots(data, set("sp3"), "m4")).toEqual([]);
  });

  it.each([
    ["sp1", "m1", { count: 3, unlockTitle: "Mission m3" }],
    ["sp1", "m3", { count: 2, unlockTitle: "Mission m5" }],
    ["sp1", "m5", { count: 1, unlockTitle: "Mission m6" }],
    ["sp1", "m6", null],
    ["sp2", "m2", { count: 1, unlockTitle: "Mission m4" }],
    // A hidden set shows no count of its own: the group's LockedRow has it.
    ["sp3", "m4", null],
  ])("%s at %s: %j", (id, current, expected) => {
    expect(lockedSpots(data, set(id), current)).toEqual(expected);
  });

  it("unlocks a spot at the later of its own mission and its area's", () => {
    const clone = structuredClone(data);
    const sp1 = clone.collectibles.find((s) => s.id === "sp1")!;
    sp1.spots![2].visible_after_mission = "m1";
    sp1.spots![1].visible_after_mission = "m6";
    // m1: sp1-02 (m6), sp1-03 (own m1 but area m5 so m5), sp1-04 (m6).
    expect(lockedSpots(clone, sp1, "m1")).toEqual({
      count: 3,
      unlockTitle: "Mission m5",
    });
  });
});

describe("a complete set counts its ticked visible spots", () => {
  it("derives found from the ticks, whatever count is stored", () => {
    const view = collectionsView(
      data,
      "m6",
      new Map([["sp1", 4]]),
      new Set(["sp1-01", "sp1-03"]),
    );
    expect(rowOf(view, "sp1")).toMatchObject({
      found: 2,
      total: 4,
      complete: true,
      at100: false,
    });
  });

  it("ignores a tick on a hidden spot", () => {
    const view = collectionsView(
      data,
      "m1",
      new Map(),
      new Set(["sp1-01", "sp1-02", "sp1-03", "sp1-04"]),
    );
    expect(rowOf(view, "sp1")?.found).toBe(1);
  });

  it("ignores ticks on spots of other sets and on orphan ids", () => {
    const view = collectionsView(
      data,
      "m6",
      new Map(),
      new Set(["sp2-01", "sp3-01", "orphan-spot"]),
    );
    expect(rowOf(view, "sp1")?.found).toBe(0);
  });

  it("reaches 100% when every spot is ticked, and feeds the header", () => {
    const view = collectionsView(
      data,
      "m6",
      new Map(),
      new Set(["sp1-01", "sp1-02", "sp1-03", "sp1-04"]),
    );
    expect(rowOf(view, "sp1")).toMatchObject({ found: 4, at100: true });
    const base = collectionsView(data, "m6", new Map(), none);
    expect(view.header.at100).toBe(base.header.at100 + 1);
  });

  it.each([
    ["a stored count above the ticks", 3, ["sp1-01"], 3],
    ["a stored count equal to the ticks", 1, ["sp1-01"], null],
    ["a stored count below the ticks", 0, ["sp1-01"], null],
    ["no stored count", undefined, [], null],
    [
      "a stored count the ticks have caught up with",
      2,
      ["sp1-01", "sp1-02"],
      null,
    ],
  ])("notes the old count for %s", (_name, stored, ticked, old) => {
    const counts = new Map(stored === undefined ? [] : [["sp1", stored]]);
    const view = collectionsView(data, "m6", counts, new Set(ticked));
    expect(rowOf(view, "sp1")?.oldCount).toBe(old);
  });

  it("leaves a partial set and a spot-less set on the stored count", () => {
    const view = collectionsView(
      data,
      "m6",
      new Map([
        ["sp2", 3],
        ["s1", 7],
      ]),
      new Set(["sp2-01", "sp2-02"]),
    );
    expect(rowOf(view, "sp2")).toMatchObject({
      found: 3,
      complete: false,
      oldCount: null,
    });
    expect(rowOf(view, "s1")).toMatchObject({
      found: 7,
      complete: false,
      oldCount: null,
    });
  });

  it("links a set row to its page only when the set lists spots", () => {
    const view = collectionsView(data, "m6", new Map(), none);
    expect(rowOf(view, "sp1")?.href).toBe("/more/collections/sp1");
    expect(rowOf(view, "sp2")?.href).toBe("/more/collections/sp2");
    expect(rowOf(view, "s1")?.href).toBeNull();
  });

  it("changes nothing for data with no spots", () => {
    const view = collectionsView(data, "m6", new Map([["s1", 7]]), none);
    expect(rowOf(view, "s1")?.found).toBe(7);
  });
});

describe("setPageView", () => {
  it.each([
    ["a hidden set", "sp3", "m4"],
    ["an unknown id", "nope", "m8"],
    ["a set that lists no spots", "s1", "m8"],
    ["an item id", "a", "m8"],
    ["a spot id", "sp1-01", "m8"],
  ])("is null for %s", (_name, id, current) => {
    expect(setPageView(data, current, none, new Map(), id)).toBeNull();
  });

  it("groups the visible spots by area in the order each area's first spot is listed, with done/total per area", () => {
    const view = setPageView(
      data,
      "m6",
      new Set(["sp1-01", "sp1-04"]),
      new Map(),
      "sp1",
    )!;
    expect(view.name).toBe("Set sp1");
    expect(view.subtitle).toBe("2 of 4 found");
    expect(
      view.groups.map((g) => [
        g.title,
        g.done,
        g.total,
        g.rows.map((r) => [r.id, r.checked]),
      ]),
    ).toEqual([
      [
        "Region One",
        1,
        2,
        [
          ["sp1-01", true],
          ["sp1-02", false],
        ],
      ],
      ["Region Two", 0, 1, [["sp1-03", false]]],
      ["District One", 1, 1, [["sp1-04", true]]],
    ]);
    expect(view.locked).toBeNull();
    expect(view.counter).toMatchObject({ complete: true, found: 2 });
  });

  it("shows only the visible spots and one LockedRow for the rest", () => {
    const view = setPageView(data, "m3", none, new Map(), "sp1")!;
    expect(view.groups.map((g) => g.rows.map((r) => r.id))).toEqual([
      ["sp1-01", "sp1-02"],
    ]);
    expect(view.locked).toEqual({ count: 2, unlockTitle: "Mission m5" });
    expect(view.subtitle).toBe("0 of 4 found");
  });

  it("keeps a partial set's stepper, with the stored count as its subtitle", () => {
    const view = setPageView(
      data,
      "m4",
      new Set(["sp2-01"]),
      new Map([["sp2", 3]]),
      "sp2",
    )!;
    expect(view.subtitle).toBe("3 of 6");
    expect(view.counter).toMatchObject({ complete: false, found: 3 });
    expect(view.groups[0].rows.map((r) => [r.id, r.checked])).toEqual([
      ["sp2-01", true],
      ["sp2-02", false],
    ]);
    expect(view.locked).toBeNull();
  });

  it("carries the old-count note on a complete set only while the stored count is above the ticks", () => {
    const counts = new Map([["sp1", 3]]);
    expect(
      setPageView(data, "m6", new Set(["sp1-01"]), counts, "sp1")!.counter
        .oldCount,
    ).toBe(3);
    expect(
      setPageView(
        data,
        "m6",
        new Set(["sp1-01", "sp1-02", "sp1-03"]),
        counts,
        "sp1",
      )!.counter.oldCount,
    ).toBeNull();
  });
});

describe("areaSpotGroups", () => {
  it("lists a sheet's spots per set in collectibles.yaml order, with done/total", () => {
    const groups = areaSpotGroups(data, "m4", "r1", new Set(["sp2-02"]));
    expect(groups.map((g) => [g.id, g.name, g.href, g.done, g.total])).toEqual([
      ["sp1", "Set sp1", "/more/collections/sp1", 0, 2],
      ["sp2", "Set sp2", "/more/collections/sp2", 1, 2],
    ]);
    expect(groups[1].rows.map((r) => [r.id, r.location, r.checked])).toEqual([
      ["sp2-01", "On the roof of the closed bowling alley.", false],
      ["sp2-02", "Hanging above the marina fuel dock.", true],
    ]);
  });

  it("tags a spot with its area only where it is finer than the sheet", () => {
    const groups = areaSpotGroups(data, "m6", "r2", none);
    const rows = groups.flatMap((g) => g.rows);
    expect(rows.find((r) => r.id === "sp1-03")).not.toHaveProperty("area");
    expect(rows.find((r) => r.id === "sp1-04")?.area).toEqual({
      slug: "d1",
      name: "District One",
    });
    // The district's own sheet needs no tag.
    const own = areaSpotGroups(data, "m6", "d1", none);
    expect(own.map((g) => g.rows.map((r) => r.id))).toEqual([["sp1-04"]]);
    expect(own[0].rows[0]).not.toHaveProperty("area");
  });

  it("leaves out a set with no visible spot in scope, and a hidden set", () => {
    expect(areaSpotGroups(data, "m4", "r2", none)).toEqual([]);
    expect(areaSpotGroups(data, "m4", "c1", none)).toEqual([]);
    expect(areaSpotGroups(data, "m4", "nope", none)).toEqual([]);
    expect(areaSpotGroups(data, "m5", "r2", none).map((g) => g.id)).toEqual([
      "sp1",
      "sp3",
    ]);
  });
});

/** Strings no view may carry at `mission`: hidden spot locations and ids. */
function hiddenSpotStrings(mission: string): string[] {
  return bannedAt(data, mission)
    .filter(([kind]) => kind === "spot")
    .map(([, text]) => text);
}

describe("spot views leak nothing past the current mission", () => {
  it("has hidden spots to leak at every mission but the last", () => {
    expect(hiddenSpotStrings("m1").length).toBeGreaterThan(0);
    expect(hiddenSpotStrings("m7").length).toBe(0);
  });

  it("names no hidden spot, set or area in any view, at every mission", () => {
    const checked = mixedChecked(data);
    const counts = new Map(data.collectibles.map((s) => [s.id, 2]));
    const leaks: string[] = [];
    for (const { slug } of data.missions) {
      const views = JSON.stringify([
        collectionsView(data, slug, counts, checked),
        ...data.collectibles.map((s) =>
          setPageView(data, slug, checked, counts, s.id),
        ),
        ...data.areas.map((a) => areaSpotGroups(data, slug, a.slug, checked)),
      ]);
      for (const [kind, text] of bannedAt(data, slug)) {
        // Set ids are short slugs: check set names only.
        const checked =
          kind === "spot" ||
          kind === "area" ||
          (kind === "set" && text.startsWith("Set "));
        if (checked && views.includes(text)) {
          leaks.push(`${slug}: ${kind} ${text}`);
        }
      }
    }
    expect(leaks).toEqual([]);
  });
});
