import { describe, expect, it } from "vitest";
import { collectionsView, setPageView } from "./collections";
import { isSetComplete } from "./curated";
import { loadCurated } from "./curated-load";
import { lockedSpots } from "./gates";
import { searchView } from "./search";
import { areaSpotGroups } from "./spots";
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

  it("tags no row of an area-grouped set", () => {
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

  it("counts the subtitle in sets, not found, and a spots set stays found", () => {
    expect(page("m5", all(["sec1-01", "sec1-03"]))!.subtitle).toBe(
      "1 of 3 sets",
    );
    expect(page("m5", none)!.subtitle).toBe("0 of 3 sets");
    expect(page("m6", all(["sp1-01"]), "sp1")!.subtitle).toBe("1 of 4 found");
  });

  it("counts a partial sections set in sets too", () => {
    const clone = structuredClone(data);
    const set = clone.collectibles.find((s) => s.id === "sec1")!;
    set.spots = set.spots!.slice(0, 4);
    const view = setPageView(
      clone,
      "m5",
      none,
      new Map([["sec1", 2]]),
      "sec1",
    )!;
    expect(view.subtitle).toBe("2 of 3 sets");
    expect(view.counter.unit).toBe("sets");
  });
});

describe("a set that names its unit", () => {
  const named = (id: string, unit: string) => {
    const clone = structuredClone(data);
    clone.collectibles.find((s) => s.id === id)!.unit = unit;
    return clone;
  };

  it("says it on the page subtitle and the Collections row: a spots set, and over the sections default", () => {
    const spots = named("sp1", "meditations");
    expect(
      setPageView(spots, "m6", all(["sp1-01"]), new Map(), "sp1")!.subtitle,
    ).toBe("1 of 4 meditations");
    expect(
      collectionsView(spots, "m6", new Map(), none)
        .groups.flatMap((g) => g.rows)
        .find((r) => r.id === "sp1")?.unit,
    ).toBe("meditations");
    const sections = named("sec1", "locations");
    expect(setPageView(sections, "m5", none, new Map(), "sec1")!.subtitle).toBe(
      "0 of 3 locations",
    );
  });

  it("names it on a partial set too", () => {
    const clone = named("sp1", "meditations");
    const set = clone.collectibles.find((s) => s.id === "sp1")!;
    set.spots = set.spots!.slice(0, 3);
    const view = setPageView(clone, "m6", none, new Map([["sp1", 2]]), "sp1")!;
    expect(view.subtitle).toBe("2 of 4 meditations");
  });
});

describe("a set page's area tags (sectioned sets roll rows up to a region)", () => {
  // The fixture's areas: c1 county > r1 region, r2 region > d1 district.
  // Each case re-areas sec1's spots on a clone, then reads the page.
  const withAreas = (
    areas: Record<string, string>,
    current: string,
    sections: Record<string, string> = {},
  ) => {
    const clone = structuredClone(data);
    for (const spot of clone.collectibles.find((s) => s.id === "sec1")!
      .spots!) {
      if (areas[spot.id] !== undefined) spot.area = areas[spot.id];
      if (sections[spot.id] !== undefined) spot.section = sections[spot.id];
    }
    return setPageView(clone, current, none, new Map(), "sec1")!;
  };
  const tags = (view: ReturnType<typeof page>, title: string) =>
    view!.groups
      .find((g) => g.title === title)!
      .rows.map((r) => r.area?.name ?? null);

  it("shows no tags where every row rolls up to one region, a district under its region included", () => {
    const view = withAreas({ "sec1-01": "r2", "sec1-03": "d1" }, "m6");
    expect(tags(view, "Harbour Quay Zone")).toEqual([null, null]);
  });

  it("shows no tags where every row is in the same area", () => {
    expect(tags(page("m5"), "Harbour Quay Zone")).toEqual([null, null]);
    expect(tags(page("m5"), "Zephyr Hollow Annex")).toEqual([null]);
  });

  it("tags every row of a mixed section with its region or county, a district as its parent region", () => {
    const view = withAreas(
      { "sec1-01": "d1", "sec1-03": "r1", "sec1-02": "c1", "sec1-04": "r2" },
      "m6",
    );
    expect(tags(view, "Harbour Quay Zone")).toEqual([
      "Region Two",
      "Region One",
    ]);
    expect(tags(view, "Foghorn Reach")).toEqual(["County One", "Region Two"]);
    expect(view.groups.flatMap((g) => g.rows).map((r) => r.area?.slug)).toEqual(
      ["r2", "r1", "c1", "r2", undefined],
    );
  });

  it("decides per section: one section can be tagged while another is not", () => {
    const view = withAreas({ "sec1-01": "r2" }, "m6");
    expect(tags(view, "Harbour Quay Zone")).toEqual([
      "Region Two",
      "Region One",
    ]);
    expect(tags(view, "Foghorn Reach")).toEqual([null, null]);
  });

  it("lets a hidden spot never decide: a section whose only differing spot is hidden has no tags", () => {
    // sec1-04 (m4) joins Harbour Quay Zone in Region Two.
    const move = { "sec1-04": "Harbour Quay Zone" };
    const early = withAreas({ "sec1-04": "r2" }, "m3", move);
    expect(early.groups[0].rows.map((r) => r.id)).toEqual([
      "sec1-01",
      "sec1-03",
    ]);
    expect(tags(early, "Harbour Quay Zone")).toEqual([null, null]);
    // The page says nothing of the hidden spot's area at m3 either.
    expect(JSON.stringify(early)).not.toContain("Region Two");
    // Visible at m5, the differing spot makes every row of the section tagged.
    const later = withAreas({ "sec1-04": "r2" }, "m5", move);
    expect(tags(later, "Harbour Quay Zone")).toEqual([
      "Region One",
      "Region One",
      "Region Two",
    ]);
  });

  it("leaves a set grouped by area untagged", () => {
    for (const row of page("m6", none, "sp1")!.groups.flatMap((g) => g.rows)) {
      expect(row).not.toHaveProperty("area");
    }
  });

  it("keeps the finest area tag on an area sheet and in search", () => {
    const sheet = areaSpotGroups(data, "m6", "r2", none);
    const sp1 = sheet.find((g) => g.id === "sp1")!;
    expect(sp1.rows.find((r) => r.id === "sp1-04")?.area).toEqual({
      slug: "d1",
      name: "District One",
    });
    const found = searchView(data, "m6", none, "jetty").spots;
    expect(found[0].rows[0].area).toEqual({
      slug: "d1",
      name: "District One",
    });
  });
});

describe("real data: tags within a section agree", () => {
  const real = loadCurated();
  const kinds = new Map(real.areas.map((a) => [a.slug, a.kind]));

  it.each(["underwater-discoveries", "kenton-sets"])(
    "%s shows, in every section at every mission, no tags or only region and county tags",
    (id) => {
      let tagged = 0;
      let untagged = 0;
      for (const { slug } of real.missions) {
        const view = setPageView(real, slug, none, new Map(), id);
        if (view === null) continue;
        for (const group of view.groups) {
          const areas = group.rows.map((r) => r.area);
          const shown = areas.filter((a) => a !== undefined);
          expect(
            shown.length === 0 || shown.length === areas.length,
            `${slug}: ${group.title} mixes tagged and untagged rows`,
          ).toBe(true);
          for (const tag of shown) {
            expect(kinds.get(tag.slug), `${slug}: ${tag.name}`).not.toBe(
              "district",
            );
          }
          if (shown.length === 0) untagged++;
          else tagged++;
        }
      }
      expect(tagged + untagged).toBeGreaterThan(0);
    },
  );

  it("tags the mainland coast's rows and leaves East of Key Lento untagged", () => {
    const last = real.missions[real.missions.length - 1].slug;
    const view = setPageView(
      real,
      last,
      none,
      new Map(),
      "underwater-discoveries",
    )!;
    const group = (title: string) =>
      view.groups.find((g) => g.title === title)!;
    expect(
      group("East of Key Lento").rows.every((r) => r.area === undefined),
    ).toBe(true);
    expect(
      group("Along the mainland coast").rows.every((r) => r.area !== undefined),
    ).toBe(true);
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

  it("says its count in sets on the CounterRow; a spots set says none", () => {
    expect(rowOf("m5", none, "sec1")?.unit).toBe("sets");
    expect(rowOf("m5", none, "sp1")).not.toHaveProperty("unit");
    expect(rowOf("m5", none, "sp2")).not.toHaveProperty("unit");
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

describe("real data: Card sets with all 18 sets listed (ADR 0023)", () => {
  const real = loadCurated();
  const last = real.missions[real.missions.length - 1].slug;
  const cardSets = real.collectibles.find((s) => s.id === "card-sets");

  it("counts ticked sets, not the hand count: read-only, no partial-list note, 15 for 100% and 3 for the trophy", () => {
    const view = setPageView(real, last, none, new Map(), "card-sets");
    // complete means the page shows no stepper and no "More spots are on the way" line
    expect(view?.counter.complete).toBe(true);
    expect(view?.subtitle).toBe("0 of 18 sets");
    expect(view?.counter.ticks).toEqual({ completion: 15, trophy: 3 });
  });

  it("keeps a saved hand count as the 'You had counted' line until the ticked sets reach it", () => {
    const counts = new Map([["card-sets", 2]]);
    expect(
      setPageView(real, last, none, counts, "card-sets")?.counter.oldCount,
    ).toBe(2);
    const sections = [
      ...new Set((cardSets?.spots ?? []).map((p) => p.section)),
    ];
    const ticked = new Set(
      (cardSets?.spots ?? [])
        .filter((p) => sections.slice(0, 2).includes(p.section))
        .map((p) => p.id),
    );
    const view = setPageView(real, last, ticked, counts, "card-sets");
    expect(view?.counter.found).toBe(2);
    expect(view?.counter.oldCount).toBeNull();
  });
});
