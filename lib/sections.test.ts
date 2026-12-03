import { describe, expect, it } from "vitest";
import { collectionsView, setPageView } from "./collections";
import { isSetComplete } from "./curated";
import { lockedSpots } from "./gates";
import { searchView } from "./search";
import { sectionData } from "./test-fixtures/curated";
import { bannedAt, mixedChecked } from "./test-fixtures/hidden";

// Fixture (see addSections): sec1 (m2, total 3, counted in sections) lists, in
// this order,
//   sec1-01 m2 r1 Harbour Quay Zone   sec1-02 m3 r1 Foghorn Reach
//   sec1-03 m2 r1 Harbour Quay Zone   sec1-04 m4 r1 Foghorn Reach
//   sec1-05 m5 r2 Zephyr Hollow Annex
// sp1 (m1, total 4, by area) and the rest come from addSpots.
const data = sectionData();
const none = new Set<string>();
const all = (ids: string[]) => new Set(ids);
const ALL_SEC1 = ["sec1-01", "sec1-02", "sec1-03", "sec1-04", "sec1-05"];

const page = (
  current: string,
  checked: ReadonlySet<string> = none,
  id = "sec1",
  counts = new Map<string, number>(),
) => setPageView(data, current, checked, counts, id);

const rowOf = (current: string, checked: ReadonlySet<string>, id: string) =>
  collectionsView(data, current, new Map(), checked)
    .groups.flatMap((g) => g.rows)
    .find((r) => r.id === id);

describe("a sectioned set's page", () => {
  it("is not there before the set shows", () => {
    expect(page("m1")).toBeNull();
  });

  it("groups the visible spots by section, in the order each section's first spot is listed", () => {
    const view = page("m5", all(["sec1-01", "sec1-05"]))!;
    expect(
      view.groups.map((g) => [
        g.title,
        g.done,
        g.total,
        g.rows.map((r) => r.id),
      ]),
    ).toEqual([
      ["Harbour Quay Zone", 1, 2, ["sec1-01", "sec1-03"]],
      ["Foghorn Reach", 0, 2, ["sec1-02", "sec1-04"]],
      ["Zephyr Hollow Annex", 1, 1, ["sec1-05"]],
    ]);
  });

  it("orders the sections by first appearance, not by area or alphabet", () => {
    const clone = structuredClone(data);
    const sec1 = clone.collectibles.find((s) => s.id === "sec1")!;
    // Zephyr first, then Harbour, then Foghorn.
    sec1.spots = [sec1.spots![4], sec1.spots![0], sec1.spots![1]];
    const view = setPageView(clone, "m5", none, new Map(), "sec1")!;
    expect(view.groups.map((g) => g.title)).toEqual([
      "Zephyr Hollow Annex",
      "Harbour Quay Zone",
      "Foghorn Reach",
    ]);
  });

  it("orders a set with no sections by the area its first spot is in, not by areas.yaml", () => {
    const clone = structuredClone(data);
    const sp1 = clone.collectibles.find((s) => s.id === "sp1")!;
    // areas.yaml order is r1, r2, d1; list d1's spot first.
    sp1.spots = [sp1.spots![3], sp1.spots![2], sp1.spots![0], sp1.spots![1]];
    const view = setPageView(clone, "m6", none, new Map(), "sp1")!;
    expect(view.groups.map((g) => g.title)).toEqual([
      "District One",
      "Region Two",
      "Region One",
    ]);
  });

  it("tags each sectioned row with its area, and tags no row of an area-grouped set", () => {
    const view = page("m5")!;
    expect(view.groups.flatMap((g) => g.rows).map((r) => r.area)).toEqual([
      { slug: "r1", name: "Region One" },
      { slug: "r1", name: "Region One" },
      { slug: "r1", name: "Region One" },
      { slug: "r1", name: "Region One" },
      { slug: "r2", name: "Region Two" },
    ]);
    const byArea = page("m6", none, "sp1")!;
    for (const row of byArea.groups.flatMap((g) => g.rows)) {
      expect(row).not.toHaveProperty("area");
    }
  });

  it.each([
    ["m2", ["Harbour Quay Zone"]],
    ["m3", ["Harbour Quay Zone", "Foghorn Reach"]],
    ["m4", ["Harbour Quay Zone", "Foghorn Reach"]],
    ["m5", ["Harbour Quay Zone", "Foghorn Reach", "Zephyr Hollow Annex"]],
  ])("at %s shows only sections with a visible spot: %j", (current, titles) => {
    expect(page(current)!.groups.map((g) => g.title)).toEqual(titles);
  });

  it("shows a half-opened section with only its visible spots, and counts the rest as locked", () => {
    const view = page("m3")!;
    expect(view.groups[1].rows.map((r) => r.id)).toEqual(["sec1-02"]);
    expect(view.groups[1].total).toBe(1);
    expect(view.locked).toEqual({ count: 2, unlockTitle: "Mission m4" });
    expect(lockedSpots(data, data.collectibles.at(-1)!, "m3")).toEqual(
      view.locked,
    );
  });

  it("keeps the subtitle as the found count of a complete set", () => {
    expect(page("m5", all(["sec1-01", "sec1-03"]))!.subtitle).toBe(
      "1 of 3 found",
    );
  });
});

describe("a set counted in sections", () => {
  const sec1 = data.collectibles.find((s) => s.id === "sec1")!;

  it("is complete when its sections reach the total, whatever the spot count", () => {
    expect(isSetComplete(sec1)).toBe(true);
    expect(sec1.spots).toHaveLength(5);
    expect(sec1.total).toBe(3);
  });

  it("is not complete with fewer sections than the total, and then keeps the stored count", () => {
    const clone = structuredClone(data);
    const set = clone.collectibles.find((s) => s.id === "sec1")!;
    set.spots = set.spots!.slice(0, 4);
    expect(isSetComplete(set)).toBe(false);
    const view = setPageView(
      clone,
      "m5",
      all(ALL_SEC1),
      new Map([["sec1", 2]]),
      "sec1",
    )!;
    expect(view.counter).toMatchObject({ complete: false, found: 2, total: 3 });
  });

  it("counts a section only once all its spots are visible and ticked", () => {
    expect(rowOf("m5", none, "sec1")).toMatchObject({
      found: 0,
      total: 3,
      complete: true,
      at100: false,
    });
    // One spot of two ticked: not yet.
    expect(rowOf("m5", all(["sec1-01"]), "sec1")?.found).toBe(0);
    expect(rowOf("m5", all(["sec1-01", "sec1-03"]), "sec1")?.found).toBe(1);
    expect(
      rowOf("m5", all(["sec1-01", "sec1-03", "sec1-05"]), "sec1")?.found,
    ).toBe(2);
  });

  it("reaches 100% when every section is done", () => {
    expect(rowOf("m5", all(ALL_SEC1), "sec1")).toMatchObject({
      found: 3,
      at100: true,
    });
  });

  it("does not count a section that has a hidden spot, even with every visible one ticked", () => {
    // At m3 sec1-04 (Foghorn) is hidden; sec1-05 (Zephyr) is hidden entirely.
    expect(rowOf("m3", all(ALL_SEC1), "sec1")?.found).toBe(1);
    // At m4 Foghorn is whole.
    expect(rowOf("m4", all(ALL_SEC1), "sec1")?.found).toBe(2);
  });

  it("ignores ticks on hidden spots and on spots of other sets", () => {
    expect(
      rowOf("m2", all([...ALL_SEC1, "sp1-01", "sp2-01"]), "sec1")?.found,
    ).toBe(1);
  });

  it("notes the stored count while it is above the sections ticked, and not once caught up", () => {
    const counts = new Map([["sec1", 2]]);
    expect(page("m5", none, "sec1", counts)!.counter.oldCount).toBe(2);
    expect(
      page("m5", all(["sec1-01", "sec1-03"]), "sec1", counts)!.counter.oldCount,
    ).toBe(2);
    expect(
      page("m5", all(["sec1-01", "sec1-03", "sec1-05"]), "sec1", counts)!
        .counter.oldCount,
    ).toBeNull();
  });
});

describe("sections leak nothing past the current mission", () => {
  // A distinctive label per section, and the missions each is wholly hidden at.
  const labels = [
    ["Harbour Quay Zone", ["m1"]],
    ["Foghorn Reach", ["m1", "m2"]],
    ["Zephyr Hollow Annex", ["m1", "m2", "m3", "m4"]],
  ] as const;

  it.each(labels)(
    "never renders %s while all its spots are hidden",
    (label, missions) => {
      for (const mission of missions) {
        const checked = mixedChecked(data);
        const counts = new Map(data.collectibles.map((s) => [s.id, 2]));
        const views = JSON.stringify([
          collectionsView(data, mission, counts, checked),
          ...data.collectibles.map((s) =>
            setPageView(data, mission, checked, counts, s.id),
          ),
          // The view echoes the query, which is no leak.
          { ...searchView(data, mission, checked, label), query: "" },
        ]);
        expect(views, `${mission}: ${label}`).not.toContain(label);
      }
    },
  );

  it("lists a section in the bans exactly while no spot of it is visible", () => {
    const sections = (mission: string) =>
      bannedAt(data, mission)
        .filter(([kind]) => kind === "section")
        .map(([, text]) => text);
    expect(sections("m1")).toEqual([
      "Harbour Quay Zone",
      "Foghorn Reach",
      "Zephyr Hollow Annex",
    ]);
    // Foghorn Reach opens with sec1-02 at m3, though sec1-04 stays hidden to m4.
    expect(sections("m2")).toEqual(["Foghorn Reach", "Zephyr Hollow Annex"]);
    expect(sections("m3")).toEqual(["Zephyr Hollow Annex"]);
    expect(sections("m5")).toEqual([]);
  });

  it("names no hidden section in any view, at every mission, whatever is ticked", () => {
    const checked = mixedChecked(data);
    const counts = new Map(data.collectibles.map((s) => [s.id, 2]));
    const leaks: string[] = [];
    for (const { slug } of data.missions) {
      const views = JSON.stringify([
        collectionsView(data, slug, counts, checked),
        ...data.collectibles.map((s) =>
          setPageView(data, slug, checked, counts, s.id),
        ),
      ]);
      for (const [kind, text] of bannedAt(data, slug)) {
        if (kind === "section" && views.includes(text)) {
          leaks.push(`${slug}: ${text}`);
        }
      }
    }
    expect(leaks).toEqual([]);
  });
});

describe("search matches a spot on its section", () => {
  const ids = (query: string, current: string) =>
    searchView(data, current, none, query).spots.map((g) => [
      g.id,
      g.rows.map((r) => r.id),
    ]);

  it("finds every visible spot of a section by its label", () => {
    expect(ids("harbour quay", "m5")).toEqual([
      ["sec1", ["sec1-01", "sec1-03"]],
    ]);
  });

  it("finds only the visible spots of a half-opened section", () => {
    expect(ids("foghorn reach", "m3")).toEqual([["sec1", ["sec1-02"]]]);
  });

  it("ANDs a section's words with the location's", () => {
    expect(ids("foghorn generator", "m5")).toEqual([["sec1", ["sec1-04"]]]);
    expect(ids("harbour generator", "m5")).toEqual([]);
  });

  it("finds nothing by a section whose spots are all hidden", () => {
    expect(ids("zephyr hollow", "m4")).toEqual([]);
    expect(ids("zephyr hollow", "m5")).toEqual([["sec1", ["sec1-05"]]]);
  });
});
