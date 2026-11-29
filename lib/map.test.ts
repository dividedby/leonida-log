import { describe, expect, it } from "vitest";
import { checklistView, itemDetail } from "./checklist";
import { loadCurated } from "./curated-load";
import { parseCurated, type CuratedData } from "./curated";
import { isAreaVisible, nextGate } from "./gates";
import {
  areaSheet,
  DISTRICT_MAP_REGIONS,
  mapView,
  type AreaSheet,
} from "./map";
import { placedData, placedRaw } from "./test-fixtures/placed";
import { treeData } from "./test-fixtures/tree";

const data = placedData();
const tree = treeData();
const real = loadCurated();

const ids = (rows: { id: string }[]) => rows.map((r) => r.id);
const sheetIds = (sheet: ReturnType<typeof areaSheet>) =>
  (sheet?.sections ?? []).flatMap((s) => ids(s.rows));
const none = new Set<string>();

function sheetOf(
  current: string,
  slug: string,
  checks: Set<string> = none,
  curated: CuratedData = data,
) {
  const sheet = areaSheet(curated, current, checks, slug);
  if (!sheet) throw new Error(`no sheet ${slug} at ${current}`);
  return sheet;
}

/** A sheet of the expected `kind`; throws when it is another kind or absent. */
function sheetKind<K extends AreaSheet["kind"]>(
  kind: K,
  current: string,
  slug: string,
  checks: Set<string> = none,
  curated: CuratedData = tree,
) {
  const sheet = sheetOf(current, slug, checks, curated);
  if (sheet.kind !== kind) throw new Error(`${slug} is a ${sheet.kind} sheet`);
  return sheet as Extract<AreaSheet, { kind: K }>;
}

const slugOf = (href: string) => href.replace("/map/", "");

/** Visible, and so is every ancestor: the rule for any area to have a sheet or a name. */
function isShown(curated: CuratedData, slug: string, current: string): boolean {
  const area = curated.areas.find((a) => a.slug === slug)!;
  return (
    isAreaVisible(curated, area, current) &&
    (area.parent === undefined || isShown(curated, area.parent, current))
  );
}

/** The map's regions, in areas.yaml order: the index space of the schematic. */
const regionsOf = (curated: CuratedData) =>
  curated.areas.filter((a) => a.kind === "region");

function regionAt(current: string, index: number, checks = none) {
  const region = mapView(data, current, checks).regions[index];
  if (!region) throw new Error(`no region ${index}`);
  return region;
}

/** Every checklist row the map is built on: all but "No longer available". */
function checklistRows(
  curated: CuratedData,
  current: string,
  checks: Set<string>,
) {
  return checklistView(curated, current, checks)
    .sections.filter((s) => s.key !== "gone")
    .flatMap((s) => s.rows);
}

const allIds = new Set([
  ...data.items.map((i) => i.id),
  ...data.optionalMissions.map((o) => o.slug),
]);
const mainSlugs = data.missions.map((m) => m.slug);

// Placed fixture (lib/test-fixtures/placed.ts): areas r1 (m1), r2 (m5) and its
// district d1 (m6). a, b, c, o1 in r1; d, o4 in r2; e in d1; o2, o3 unplaced.
describe("mapView regions", () => {
  it("names and links a reached region and leaves an unreached one as an index", () => {
    const view = mapView(data, "m1", none);
    expect(view.regions).toEqual([
      {
        reached: true,
        index: 0,
        name: "Region One",
        href: "/map/r1",
        badge: 2,
      },
      { reached: false, index: 1 },
    ]);
  });

  it("reaches a region at its visible_after_mission", () => {
    expect(regionAt("m4", 1)).toEqual({ reached: false, index: 1 });
    expect(regionAt("m5", 1)).toMatchObject({
      reached: true,
      name: "Region Two",
      href: "/map/r2",
    });
  });

  it("lists regions only; a district rolls up into its region", () => {
    for (const current of mainSlugs) {
      expect(mapView(data, current, none).regions.map((r) => r.index)).toEqual([
        0, 1,
      ]);
    }
  });

  it("gives an unreached region no name, slug, href or alias anywhere in the view", () => {
    const json = JSON.stringify(mapView(data, "m1", none));
    for (const text of ["Region Two", "r2", "d1", "District One", "/map/r2"]) {
      expect(json).not.toContain(text);
    }
    expect(Object.keys(regionAt("m1", 1)).sort()).toEqual(["index", "reached"]);
  });

  it("keeps one index space for reached and unreached regions", () => {
    // index is the position among regions in areas.yaml: the schematic draws
    // region i with shape i whether or not it is reached.
    const regions = regionsOf(data);
    expect(regions.map((a) => a.slug)).toEqual(["r1", "r2"]);
    const reached = mapView(data, "m8", none).regions;
    expect(reached.map((r) => (r.reached ? r.name : null))).toEqual(
      regions.map((a) => a.name),
    );
  });

  it("lists a reached county by name and link, and its regions stay regions", () => {
    for (const current of mainSlugs) {
      const view = mapView(data, current, none);
      expect(view.counties).toEqual([{ name: "County One", href: "/map/c1" }]);
      expect(view.regions).toHaveLength(2);
    }
  });

  it("keeps the index when a county is placed first in the file", () => {
    const first = {
      ...data,
      areas: [
        ...data.areas.filter((a) => a.kind === "county"),
        ...data.areas.filter((a) => a.kind !== "county"),
      ],
    };
    expect(first.areas[0].kind).toBe("county");
    for (const current of mainSlugs) {
      expect(mapView(first, current, none)).toEqual(
        mapView(data, current, none),
      );
    }
  });
});

describe("mapView header", () => {
  it.each([
    { current: "m1", eyebrow: "Before Mission m3" },
    { current: "m3", eyebrow: "Before Mission m3" },
    { current: "m4", eyebrow: "Before Mission m7" },
  ])("names the next gate at $current", ({ current, eyebrow }) => {
    expect(mapView(data, current, none).header).toEqual({
      eyebrow,
      title: "Map",
    });
  });

  it("has no eyebrow after the last gate", () => {
    const header = mapView(data, "m8", none).header;
    expect(header).toEqual({ title: "Map" });
    expect("eyebrow" in header).toBe(false);
  });
});

describe("mapView badges", () => {
  it("counts the unticked rows of the region's sheet", () => {
    expect(regionAt("m1", 0)).toMatchObject({ badge: 2 });
    expect(regionAt("m1", 0, new Set(["a"]))).toMatchObject({ badge: 1 });
    expect(regionAt("m1", 0, new Set(["a", "o1"]))).toMatchObject({ badge: 0 });
  });

  it("matches the sheet's own left count", () => {
    for (const current of mainSlugs) {
      for (const checks of [none, new Set(["a", "d", "o4"]), allIds]) {
        for (const region of mapView(data, current, checks).regions) {
          if (!region.reached) continue;
          const slug = region.href.replace("/map/", "");
          expect(region.badge).toBe(sheetOf(current, slug, checks).header.left);
        }
      }
    }
  });

  it("leaves a closed unticked row out, and a ticked closed row on the sheet but out of the badge", () => {
    // b closes at m3, so at m3 it can't be done
    expect(sheetIds(areaSheet(data, "m3", none, "r1"))).toEqual(["a", "c"]);
    expect(regionAt("m3", 0)).toMatchObject({ badge: 2 });
    const ticked = new Set(["b"]);
    expect(sheetIds(areaSheet(data, "m3", ticked, "r1"))).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(regionAt("m3", 0, ticked)).toMatchObject({ badge: 2 });
  });

  it("rolls a district's rows up into its region", () => {
    // at m7: d, o4 in r2 and e in d1
    expect(regionAt("m7", 1)).toMatchObject({ badge: 3 });
    expect(regionAt("m7", 1, new Set(["e"]))).toMatchObject({ badge: 2 });
  });
});

describe("mapView anywhere", () => {
  it("holds the rows with no area, counted like a checklist section", () => {
    const anywhere = mapView(data, "m1", new Set(["o2"])).anywhere;
    expect(anywhere).toMatchObject({
      key: "anywhere",
      title: "Anywhere",
      done: 1,
      total: 1,
    });
    expect(ids(anywhere!.rows)).toEqual(["o2"]);
  });

  it("is null when every row is placed", () => {
    expect(mapView(data, "m5", none).anywhere).not.toBeNull();
    expect(mapView(data, "m8", none).anywhere).toBeNull();
  });

  it("leaves closed unticked rows out and keeps unplaced safe-to-leave rows", () => {
    // o2 and o1 close at m3; o3 closes at m7
    expect(mapView(data, "m3", none).anywhere).toBeNull();
    expect(ids(mapView(data, "m4", none).anywhere!.rows)).toEqual(["o3"]);
    expect(mapView(data, "m7", none).anywhere).toBeNull();
  });
});

describe("mapView rows", () => {
  it("are the checklist's own rows", () => {
    for (const current of mainSlugs) {
      const view = mapView(data, current, new Set(["a", "o4"]));
      const sheets = view.regions.flatMap((r) =>
        r.reached
          ? sheetOf(current, r.href.replace("/map/", ""), new Set(["a", "o4"]))
              .sections
          : [],
      );
      const rows = [
        ...sheets,
        ...(view.anywhere ? [view.anywhere] : []),
      ].flatMap((s) => s.rows);
      const byId = new Map(
        checklistRows(data, current, new Set(["a", "o4"])).map((r) => [
          r.id,
          r,
        ]),
      );
      for (const row of rows) expect(row).toEqual(byId.get(row.id));
    }
  });

  it("partitions the checklist's rows: each in Anywhere or one region's sheet", () => {
    for (const current of mainSlugs) {
      for (const checks of [none, new Set(["a", "d", "o1"]), allIds]) {
        const view = mapView(data, current, checks);
        const placed = view.regions.flatMap((r) =>
          r.reached
            ? sheetIds(
                areaSheet(data, current, checks, r.href.replace("/map/", "")),
              )
            : [],
        );
        const listed = [...placed, ...ids(view.anywhere?.rows ?? [])];
        const expected = checklistRows(data, current, checks);
        expect(listed.sort(), `${current}`).toEqual(ids(expected).sort());

        const left = view.regions.reduce(
          (n, r) => n + (r.reached ? r.badge : 0),
          0,
        );
        const anywhereLeft = (view.anywhere?.rows ?? []).filter(
          (r) => !r.checked,
        ).length;
        expect(left + anywhereLeft, `${current} badges`).toBe(
          expected.filter((r) => !r.checked).length,
        );
      }
    }
  });

  it("after the last gate are the safe-to-leave optionals only", () => {
    const view = mapView(data, "m8", none);
    expect(view.regions[1]).toMatchObject({ reached: true, badge: 1 });
    expect(sheetIds(areaSheet(data, "m8", none, "r2"))).toEqual(["o4"]);
    expect(sheetIds(areaSheet(data, "m8", none, "r1"))).toEqual([]);
  });
});

describe("areaSheet", () => {
  it("groups like the checklist: categories, optional missions, safe to leave", () => {
    const sheet = sheetOf("m5", "r2");
    expect(sheet.sections.map((s) => [s.key, s.title, ids(s.rows)])).toEqual([
      ["category-General", "General", ["d"]],
      ["safe", "Safe to leave", ["o4"]],
    ]);
    const r1 = sheetOf("m2", "r1");
    expect(r1.sections.map((s) => [s.title, ids(s.rows)])).toEqual([
      ["General", ["a", "b"]],
      ["Optional missions", ["o1"]],
    ]);
  });

  it("recomputes each section's and the header's counts for the area", () => {
    const sheet = sheetOf("m2", "r1", new Set(["a", "o2"]));
    expect(sheet.sections.map((s) => [s.title, s.done, s.total])).toEqual([
      ["General", 1, 2],
      ["Optional missions", 0, 1],
    ]);
    expect(sheet.header).toEqual({
      name: "Region One",
      left: 2,
      done: 1,
      total: 3,
      subtitle: "2 to do here",
    });
  });

  it.each([
    {
      name: "something left",
      checks: new Set<string>(),
      subtitle: "2 to do here",
    },
    {
      name: "everything ticked",
      checks: new Set(["a", "c", "o1"]),
      subtitle: "All done here",
    },
  ])("words the header subtitle for $name", ({ checks, subtitle }) => {
    expect(sheetOf("m3", "r1", checks).header.subtitle).toBe(subtitle);
  });

  it("says nothing is here yet for an area with no rows", () => {
    expect(sheetOf("m8", "r1").header.subtitle).toBe("Nothing here yet");
  });

  it("includes a region's districts' rows", () => {
    expect(sheetIds(areaSheet(data, "m7", none, "r2")).sort()).toEqual([
      "d",
      "e",
      "o4",
    ]);
  });

  it("is empty but present for a reached area with no rows", () => {
    expect(sheetOf("m8", "r1")).toEqual({
      kind: "region",
      back: { href: "/map", label: "Back to map" },
      parent: "County One",
      districts: [],
      header: {
        name: "Region One",
        left: 0,
        done: 0,
        total: 0,
        subtitle: "Nothing here yet",
      },
      sections: [],
    });
  });

  it.each([
    { name: "an unknown slug", current: "m8", slug: "nope" },
    { name: "an unreached region", current: "m1", slug: "r2" },
    { name: "a district before its region", current: "m4", slug: "d1" },
    { name: "a district before it is visible", current: "m5", slug: "d1" },
  ])("is null for $name", ({ current, slug }) => {
    expect(areaSheet(data, current, none, slug)).toBeNull();
  });

  it("gives a region the same rows and badge when a district with no rows is added", () => {
    const raw = placedRaw();
    raw.areas.areas.push({
      slug: "d2",
      name: "District Two",
      kind: "district",
      parent: "r2",
      visible_after_mission: "m5",
      sources: raw.areas.areas[0].sources,
    });
    const grown = parseCurated(raw);
    for (const current of mainSlugs) {
      expect(mapView(grown, current, none), current).toEqual(
        mapView(data, current, none),
      );
      for (const slug of ["r1", "r2"]) {
        const strip = (sheet: AreaSheet | null) =>
          sheet?.kind === "region" ? { ...sheet, districts: [] } : sheet;
        expect(
          strip(areaSheet(grown, current, none, slug)),
          `${slug} at ${current}`,
        ).toEqual(strip(areaSheet(data, current, none, slug)));
      }
    }
  });

  it("lists the added district on its region's sheet once reached", () => {
    const raw = placedRaw();
    raw.areas.areas.push({
      slug: "d2",
      name: "District Two",
      kind: "district",
      parent: "r2",
      visible_after_mission: "m5",
      sources: raw.areas.areas[0].sources,
    });
    const grown = parseCurated(raw);
    expect(sheetKind("region", "m5", "r2", none, grown).districts).toEqual([
      { name: "District Two", href: "/map/d2", badge: 0 },
    ]);
  });

  it("throws on an unknown or optional current mission", () => {
    expect(() => mapView(data, "nope", none)).toThrow(/nope/);
    expect(() => areaSheet(data, "o1", none, "r1")).toThrow(/o1/);
  });
});

// Tree fixture (lib/test-fixtures/tree.ts): county c1 (m1) holds regions r1
// (m1) and r2 (m5) and the town d3 (m3); r1 holds d2 (m1), r2 holds d1 (m6);
// county c2 (m4) holds region r3 (m4) and the town d4 (m5). Rows: a b c on r1,
// d on r2, e on d1, f on c1, g on d2, h on d3, i on r3, j on d4, o1 on r1, o2 on
// c1, o4 on r2; o3 unplaced.
const treeIds = new Set([
  ...tree.items.map((i) => i.id),
  ...tree.optionalMissions.map((o) => o.slug),
]);

describe("mapView counties", () => {
  it("names and links the reached counties, in file order, and nothing else", () => {
    expect(mapView(tree, "m1", none).counties).toEqual([
      { name: "County One", href: "/map/c1" },
    ]);
    expect(mapView(tree, "m4", none).counties).toEqual([
      { name: "County One", href: "/map/c1" },
      { name: "County Two", href: "/map/c2" },
    ]);
  });

  it("gives an unreached county no name, slug, href or count anywhere in the view", () => {
    for (const current of ["m1", "m2", "m3"]) {
      const json = JSON.stringify(mapView(tree, current, none));
      for (const text of [
        "County Two",
        "c2",
        "/map/c2",
        "Region Three",
        "r3",
      ]) {
        expect(json, `${current}: ${text}`).not.toContain(text);
      }
    }
  });

  it("has no count on a county", () => {
    for (const current of mainSlugs) {
      for (const county of mapView(tree, current, treeIds).counties) {
        expect(Object.keys(county).sort()).toEqual(["href", "name"]);
      }
    }
  });
});

describe("county sheet", () => {
  it("holds the county's own rows and its towns' rows, not its regions'", () => {
    const sheet = sheetKind("county", "m3", "c1");
    expect(sheetIds(sheet).sort()).toEqual(["f", "h"]);
    expect(sheet.header).toEqual({
      name: "County One",
      left: 2,
      done: 0,
      total: 2,
      subtitle: "2 to do here",
    });
  });

  it("counts a ticked row as done, like any sheet", () => {
    const sheet = sheetKind("county", "m2", "c1", new Set(["o2"]));
    expect(sheetIds(sheet).sort()).toEqual(["f", "o2"]);
    expect(sheet.header).toMatchObject({ left: 1, done: 1, total: 2 });
  });

  it("never carries a row placed on a region or a region's district", () => {
    for (const current of mainSlugs) {
      const own = sheetIds(sheetKind("county", current, "c1", treeIds));
      for (const id of ["a", "b", "c", "d", "e", "g", "o1", "o4"]) {
        expect(own, `${id} at ${current}`).not.toContain(id);
      }
    }
  });

  it("links its reached regions, each with the badge of the region's sheet", () => {
    expect(sheetKind("county", "m3", "c1").regions).toEqual([
      { name: "Region One", href: "/map/r1", badge: 3 },
    ]);
    const later = sheetKind("county", "m7", "c1", new Set(["a"]));
    expect(later.regions.map((r) => r.name)).toEqual([
      "Region One",
      "Region Two",
    ]);
    for (const r of later.regions) {
      expect(r.badge).toBe(
        sheetOf("m7", slugOf(r.href), new Set(["a"]), tree).header.left,
      );
    }
  });

  it("lists its county-parented districts as towns, each with its sheet's badge", () => {
    expect(sheetKind("county", "m2", "c1").towns).toEqual([]);
    expect(sheetKind("county", "m3", "c1").towns).toEqual([
      { name: "Town Three", href: "/map/d3", badge: 1 },
    ]);
    expect(sheetKind("county", "m3", "c1", new Set(["h"])).towns[0].badge).toBe(
      0,
    );
  });

  it("lists no region's district as a town", () => {
    const json = JSON.stringify(sheetKind("county", "m8", "c1").towns);
    expect(json).not.toContain("District");
  });

  it("leaves an unreached region and town out, naming neither", () => {
    const sheet = sheetKind("county", "m4", "c2");
    expect(sheet.regions.map((r) => r.name)).toEqual(["Region Three"]);
    expect(sheet.towns).toEqual([]);
    expect(JSON.stringify(sheet)).not.toMatch(/Town Four|d4/);
    expect(sheetKind("county", "m5", "c2").towns.map((t) => t.name)).toEqual([
      "Town Four",
    ]);
  });

  it("has no county badge", () => {
    const sheet = sheetKind("county", "m3", "c1");
    expect(Object.keys(sheet).sort()).toEqual([
      "back",
      "header",
      "kind",
      "regions",
      "sections",
      "towns",
    ]);
    expect(Object.keys(sheet.header).sort()).toEqual([
      "done",
      "left",
      "name",
      "subtitle",
      "total",
    ]);
  });

  it("is present with no rows for a reached county with nothing placed", () => {
    expect(sheetKind("county", "m4", "c2")).toMatchObject({
      header: { left: 0, total: 0, subtitle: "Nothing here yet" },
      sections: [],
    });
  });
});

describe("region sheet districts", () => {
  it("lists the reached districts as links with the badge of each district's sheet", () => {
    expect(sheetKind("region", "m3", "r1").districts).toEqual([
      { name: "District Two", href: "/map/d2", badge: 1 },
    ]);
    expect(sheetKind("region", "m6", "r2").districts).toEqual([
      { name: "District One", href: "/map/d1", badge: 0 },
    ]);
    expect(sheetKind("region", "m7", "r2").districts[0].badge).toBe(1);
  });

  it("omits an unreached district, and its name, slug and count with it", () => {
    const sheet = sheetKind("region", "m5", "r2");
    expect(sheet.districts).toEqual([]);
    expect(JSON.stringify(sheet)).not.toMatch(/District One|d1/);
  });

  it("rolls its districts' rows up: badge, left and the sheet agree", () => {
    for (const current of mainSlugs) {
      for (const checks of [none, new Set(["g", "e"]), treeIds]) {
        for (const r of mapView(tree, current, checks).regions) {
          if (!r.reached) continue;
          const slug = slugOf(r.href);
          const sheet = sheetKind("region", current, slug, checks);
          expect(r.badge).toBe(sheet.header.left);
          const own = new Set(
            tree.areas
              .filter(
                (a) =>
                  a.slug === slug ||
                  (a.kind === "district" && a.parent === slug),
              )
              .map((a) => a.slug),
          );
          const expected = checklistRows(tree, current, checks)
            .filter((row) => row.area !== undefined && own.has(row.area.slug))
            .map((row) => row.id);
          expect(sheetIds(sheet).sort(), `${slug} at ${current}`).toEqual(
            expected.sort(),
          );
        }
      }
    }
  });
});

describe("district sheet", () => {
  it("holds the district's own rows only", () => {
    const sheet = sheetKind("district", "m3", "d2");
    expect(sheetIds(sheet)).toEqual(["g"]);
    expect(sheet.header).toMatchObject({
      name: "District Two",
      left: 1,
      total: 1,
    });
    expect(Object.keys(sheet).sort()).toEqual([
      "back",
      "header",
      "kind",
      "parent",
      "sections",
    ]);
  });

  it("is a subset of its parent's sheet, region or county", () => {
    for (const current of mainSlugs) {
      for (const [district, parent] of [
        ["d2", "r1"],
        ["d1", "r2"],
        ["d3", "c1"],
        ["d4", "c2"],
      ]) {
        if (!isShown(tree, district, current)) continue;
        const rows = sheetIds(areaSheet(tree, current, treeIds, district));
        const up = sheetIds(areaSheet(tree, current, treeIds, parent));
        for (const id of rows) expect(up, `${district} ${id}`).toContain(id);
      }
    }
  });
});

describe("area sheet back target", () => {
  it.each([
    { current: "m1", slug: "r1", back: { href: "/map", label: "Back to map" } },
    { current: "m1", slug: "c1", back: { href: "/map", label: "Back to map" } },
    {
      current: "m1",
      slug: "d2",
      back: { href: "/map/r1", label: "Back to Region One" },
    },
    {
      current: "m3",
      slug: "d3",
      back: { href: "/map/c1", label: "Back to County One" },
    },
    {
      current: "m6",
      slug: "d1",
      back: { href: "/map/r2", label: "Back to Region Two" },
    },
  ])("is $back.href for $slug", ({ current, slug, back }) => {
    expect(sheetOf(current, slug, none, tree).back).toEqual(back);
  });
});

describe("area sheet parent", () => {
  it.each([
    { current: "m1", slug: "c1", parent: undefined },
    { current: "m1", slug: "r1", parent: "County One" },
    { current: "m1", slug: "d2", parent: "Region One" },
    { current: "m3", slug: "d3", parent: "County One" },
    { current: "m6", slug: "d1", parent: "Region Two" },
  ])("is $parent for $slug", ({ current, slug, parent }) => {
    const sheet = sheetOf(current, slug, none, tree);
    expect(sheet.parent).toBe(parent);
    // A county has no parent key at all, not an undefined one.
    expect("parent" in sheet).toBe(parent !== undefined);
  });
});

describe("rollup", () => {
  it("lists each row on exactly one of Anywhere, a county sheet or a region sheet", () => {
    for (const current of mainSlugs) {
      for (const checks of [none, new Set(["a", "f", "h", "o2"]), treeIds]) {
        const view = mapView(tree, current, checks);
        const counties = view.counties.map((c) =>
          sheetKind("county", current, slugOf(c.href), checks),
        );
        const regions = view.regions.flatMap((r) =>
          r.reached
            ? [sheetKind("region", current, slugOf(r.href), checks)]
            : [],
        );
        const listed = [
          ...counties.flatMap(sheetIds),
          ...regions.flatMap(sheetIds),
          ...ids(view.anywhere?.rows ?? []),
        ];
        const expected = checklistRows(tree, current, checks);
        expect(listed.sort(), current).toEqual(ids(expected).sort());

        const left =
          counties.reduce((n, s) => n + s.header.left, 0) +
          view.regions.reduce((n, r) => n + (r.reached ? r.badge : 0), 0) +
          (view.anywhere?.rows ?? []).filter((r) => !r.checked).length;
        expect(left, `${current} unticked`).toBe(
          expected.filter((r) => !r.checked).length,
        );
      }
    }
  });
});

describe("districtMap", () => {
  const withMap = (current: string, slug: string, regions: string[]) => {
    const sheet = areaSheet(tree, current, none, slug, regions);
    if (sheet?.kind !== "region") throw new Error(`no region sheet ${slug}`);
    return sheet;
  };

  it("draws a region's districts one shape each, an unreached one as its index alone", () => {
    expect(withMap("m5", "r2", ["r2"]).districtMap).toEqual([
      { reached: false, index: 0 },
    ]);
    expect(withMap("m6", "r2", ["r2"]).districtMap).toEqual([
      {
        reached: true,
        index: 0,
        name: "District One",
        href: "/map/d1",
        badge: 0,
      },
    ]);
  });

  it("gives an unreached shape no name, slug, href or count", () => {
    const sheet = withMap("m5", "r2", ["r2"]);
    expect(JSON.stringify(sheet)).not.toMatch(/District One|d1/);
    expect(Object.keys(sheet.districtMap![0]).sort()).toEqual([
      "index",
      "reached",
    ]);
  });

  it("is absent for a region the code doesn't draw", () => {
    expect("districtMap" in withMap("m6", "r2", ["r1"])).toBe(false);
    for (const current of mainSlugs) {
      for (const a of tree.areas) {
        const sheet = areaSheet(tree, current, none, a.slug);
        if (sheet) expect("districtMap" in sheet, a.slug).toBe(false);
      }
    }
  });

  it("is absent on county and district sheets even when their slug is listed", () => {
    for (const slug of ["c1", "d2"]) {
      const sheet = areaSheet(tree, "m8", none, slug, [slug]);
      expect(sheet).not.toBeNull();
      expect("districtMap" in sheet!).toBe(false);
    }
  });

  it("matches the districts list: the reached shapes are exactly the listed rows", () => {
    for (const current of mainSlugs) {
      if (!isShown(tree, "r2", current)) continue;
      const sheet = withMap(current, "r2", ["r2"]);
      const shapes = (sheet.districtMap ?? []).flatMap((d) =>
        d.reached ? [{ name: d.name, href: d.href, badge: d.badge }] : [],
      );
      expect(shapes).toEqual(sheet.districts);
    }
  });

  describe("on the real data", () => {
    const first = real.missions[0].slug;
    const regionSheet = (slug: string) => {
      const sheet = areaSheet(real, first, none, slug);
      if (sheet?.kind !== "region") throw new Error(`no region sheet ${slug}`);
      return sheet;
    };
    const districtsOf = (slug: string) =>
      real.areas.filter((a) => a.kind === "district" && a.parent === slug);

    it("draws exactly Vice City, and the constant names real regions", () => {
      expect([...DISTRICT_MAP_REGIONS]).toEqual(["vice-city"]);
      for (const slug of DISTRICT_MAP_REGIONS) {
        expect(real.areas.find((a) => a.slug === slug)?.kind).toBe("region");
      }
      for (const a of real.areas.filter((a) => a.kind === "region")) {
        expect("districtMap" in regionSheet(a.slug), a.slug).toBe(
          DISTRICT_MAP_REGIONS.includes(a.slug),
        );
      }
    });

    it("has one shape per Vice City district, in file order, indexes 0..n-1", () => {
      const districts = districtsOf("vice-city");
      expect(districts.length).toBeGreaterThan(0);
      const map = regionSheet("vice-city").districtMap!;
      expect(map).toHaveLength(districts.length);
      expect(map.map((d) => d.index)).toEqual(districts.map((_, i) => i));
      expect(map.map((d) => (d.reached ? d.name : null))).toEqual(
        districts.map((d) => d.name),
      );
      expect(regionSheet("vice-city").districts.map((d) => d.name)).toEqual(
        districts.map((d) => d.name),
      );
    });
  });
});

// Sweeps every area at every mission on the real data; own timeout, as the
// leak sweeps below, so a loaded machine doesn't trip the 5s default.
describe("area sheet and view visibility", { timeout: 30_000 }, () => {
  it("is null for every area not shown at a mission, whatever its kind", () => {
    for (const curated of [tree, real]) {
      for (const mission of curated.missions) {
        for (const a of curated.areas) {
          const sheet = areaSheet(curated, mission.slug, none, a.slug);
          expect(sheet !== null, `${a.slug} at ${mission.slug}`).toBe(
            isShown(curated, a.slug, mission.slug),
          );
          if (sheet) expect(sheet.kind).toBe(a.kind);
        }
      }
    }
  });

  it("is null for an unknown slug at every mission", () => {
    for (const mission of tree.missions) {
      expect(areaSheet(tree, mission.slug, none, "nope")).toBeNull();
    }
  });

  it.each([
    { name: "region", slug: "r1", child: "d2", parentName: "Region One" },
    { name: "county", slug: "c1", child: "r1", parentName: "County One" },
  ])("gives nothing of a $name's children while the $name is hidden", (c) => {
    // The parsed data can't hold a child before its parent, so break it by hand.
    const broken = structuredClone(tree);
    broken.areas.find((a) => a.slug === c.slug)!.visible_after_mission = "m3";
    for (const current of ["m1", "m2"]) {
      expect(areaSheet(broken, current, none, c.slug)).toBeNull();
      expect(areaSheet(broken, current, none, c.child)).toBeNull();
      const json = JSON.stringify([
        mapView(broken, current, treeIds),
        ...broken.areas.map((a) => areaSheet(broken, current, treeIds, a.slug)),
      ]);
      expect(json).not.toContain(c.parentName);
      expect(json).not.toContain(`"${c.slug}"`);
      expect(json).not.toContain(`/map/${c.child}`);
    }
    expect(areaSheet(broken, "m3", none, c.child)).not.toBeNull();
  });

  it("leaves a region whose county is hidden unreached on the map", () => {
    const broken = structuredClone(tree);
    broken.areas.find((a) => a.slug === "c1")!.visible_after_mission = "m3";
    expect(mapView(broken, "m1", none).regions[0]).toEqual({
      reached: false,
      index: 0,
    });
    expect(mapView(broken, "m1", none).counties).toEqual([]);
  });
});

const key = /lock|hidden/i;

function keysOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysOf);
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([k, v]) => [k, ...keysOf(v)]);
  }
  return [];
}

/** One mission's map views, built once for both sweeps to read. */
function buildViews(
  curated: CuratedData,
  current: string,
  checks: Set<string>,
) {
  return {
    view: mapView(curated, current, checks),
    sheets: curated.areas.map((a) =>
      areaSheet(curated, current, checks, a.slug),
    ),
  };
}
type Built = ReturnType<typeof buildViews>;

// A detail sheet doesn't depend on what is ticked, so the two tick sets share it.
const detailCache = new WeakMap<
  CuratedData,
  Map<string, ReturnType<typeof itemDetail>[]>
>();
function detailsAt(curated: CuratedData, current: string) {
  const perMission = detailCache.get(curated) ?? new Map();
  detailCache.set(curated, perMission);
  if (!perMission.has(current)) {
    perMission.set(
      current,
      [
        ...curated.items.map((i) => i.id),
        ...curated.optionalMissions.map((o) => o.slug),
      ].map((id) => itemDetail(curated, id, current)),
    );
  }
  return perMission.get(current)!;
}

/** Every leak the map's view models could carry, for one mission as current. */
function leaks(curated: CuratedData, current: string, built: Built) {
  const mission = curated.missions.find((m) => m.slug === current)!;
  // A detail sheet's own text (an optional's note can name a later item) is
  // the checklist sweep's to check; here it only has to name no hidden area,
  // which is what its path adds.
  const found: string[] = [];
  const gate = nextGate(curated, current);
  const reachedChapter =
    curated.chapters.find((c) => c.slug === mission.chapter)?.order ?? 0;
  const hiddenAreaTexts = curated.areas
    .filter((a) => !isAreaVisible(curated, a, current))
    .flatMap((a) =>
      [a.name, ...(a.aliases ?? []), `"${a.slug}"`, `/map/${a.slug}`].map(
        (text) => ({ slug: a.slug, text }),
      ),
    );
  const laterMissions = curated.missions.filter(
    (m) => m.order > mission.order && m.slug !== gate?.mission,
  );
  const unopened = curated.optionalMissions.filter(
    (o) => o.opensOrder > mission.order,
  );
  const unreached = curated.chapters.filter((c) => c.order > reachedChapter);
  const hiddenItems = curated.items.filter(
    (item) =>
      (curated.missions.find((m) => m.slug === item.visible_after_mission)
        ?.order ?? Infinity) > mission.order,
  );
  const scan = (view: unknown, isDetail: boolean) => {
    const json = JSON.stringify(view);
    const has = (text: string) => json.includes(text);
    for (const k of keysOf(view)) {
      if (key.test(k)) found.push(`${current}: key ${k}`);
    }
    for (const { slug, text } of hiddenAreaTexts) {
      if (has(text)) found.push(`${current}: area ${slug} as ${text}`);
    }
    if (isDetail) return;
    for (const m of laterMissions) {
      if (has(m.title) || has(`"${m.slug}"`)) {
        found.push(`${current}: mission ${m.slug}`);
      }
    }
    for (const o of unopened) {
      if (has(o.title) || has(`"${o.slug}"`)) {
        found.push(`${current}: optional ${o.slug}`);
      }
    }
    for (const c of unreached) {
      if (has(c.title)) found.push(`${current}: chapter ${c.slug}`);
    }
    for (const item of hiddenItems) {
      if (has(item.title) || has(`"${item.id}"`)) {
        found.push(`${current}: item ${item.id}`);
      }
    }
  };
  for (const view of [built.view, ...built.sheets]) scan(view, false);
  for (const detail of detailsAt(curated, current)) scan(detail, true);
  return found;
}

const sorted = (value: object) => Object.keys(value).sort();
const LINK = ["badge", "href", "name"];
const REACHED = ["badge", "href", "index", "name", "reached"];
const SHEET_KEYS = {
  county: ["back", "header", "kind", "regions", "sections", "towns"],
  region: ["back", "districts", "header", "kind", "parent", "sections"],
  district: ["back", "header", "kind", "parent", "sections"],
};

/**
 * The exact keys every shape may carry: an unreached shape is its index alone,
 * a county on the map is a name and a link, and no sheet has a key outside its
 * kind's set, so a count or a name can't slip in beside the typed fields.
 */
function shapeProblems(curated: CuratedData, current: string, built: Built) {
  const found: string[] = [];
  const { view } = built;
  const expectKeys = (where: string, value: object, keys: string[]) => {
    if (sorted(value).join() !== keys.join()) {
      found.push(`${current}: ${where} has keys ${sorted(value).join()}`);
    }
  };
  expectKeys("view", view, ["anywhere", "counties", "header", "regions"]);
  for (const c of view.counties) expectKeys("county", c, ["href", "name"]);
  for (const r of view.regions) {
    expectKeys("region", r, r.reached ? REACHED : ["index", "reached"]);
  }
  for (const [i, a] of curated.areas.entries()) {
    const sheet = built.sheets[i];
    if (!sheet) continue;
    const shapes = (sheet.kind === "region" && sheet.districtMap) || [];
    expectKeys(
      `${a.slug} sheet`,
      sheet,
      [
        ...SHEET_KEYS[sheet.kind],
        ...(sheet.kind === "region" && sheet.districtMap
          ? ["districtMap"]
          : []),
      ].sort(),
    );
    expectKeys(`${a.slug} header`, sheet.header, [
      "done",
      "left",
      "name",
      "subtitle",
      "total",
    ]);
    expectKeys(`${a.slug} back`, sheet.back, ["href", "label"]);
    const links = [
      ...(sheet.kind === "county" ? [...sheet.regions, ...sheet.towns] : []),
      ...(sheet.kind === "region" ? sheet.districts : []),
    ];
    for (const l of links) expectKeys(`${a.slug} link`, l, LINK);
    for (const d of shapes) {
      expectKeys(
        `${a.slug} shape`,
        d,
        d.reached ? REACHED : ["index", "reached"],
      );
    }
  }
  return found;
}

const tickSets = (curated: CuratedData) => [
  { name: "nothing ticked", checks: new Set<string>() },
  {
    name: "everything ticked",
    checks: new Set([
      ...curated.items.map((i) => i.id),
      ...curated.optionalMissions.map((o) => o.slug),
    ]),
  },
];

describe.each([
  { name: "placed fixture", curated: data },
  { name: "tree fixture with later areas", curated: tree },
  { name: "real data", curated: real },
])("map view models leaks ($name)", { timeout: 120_000 }, ({ curated }) => {
  it.each(tickSets(curated))(
    "name nothing past the current mission and carry no locked count ($name)",
    ({ checks }) => {
      const found = curated.missions.flatMap((m) => {
        const built = buildViews(curated, m.slug, checks);
        return [
          ...leaks(curated, m.slug, built),
          ...shapeProblems(curated, m.slug, built),
        ];
      });
      expect(found).toEqual([]);
    },
  );

  it("show every region by index and name only the reached ones", () => {
    for (const mission of curated.missions) {
      const view = mapView(curated, mission.slug, none);
      const top = regionsOf(curated);
      expect(view.regions.map((r) => r.index)).toEqual(top.map((_, i) => i));
      view.regions.forEach((r, i) => {
        expect(r.reached, `${top[i].slug} at ${mission.slug}`).toBe(
          isShown(curated, top[i].slug, mission.slug),
        );
      });
    }
  });
});

// The real data has every area at the prologue, so its sweep proves the shapes
// only. These guard the fixtures from passing a sweep with nothing to hide.
describe("map leak sweeps are not vacuous", () => {
  it.each(["county", "region", "district"])(
    "the tree fixture has a %s that is hidden at some mission and shown later",
    (kind) => {
      const areas = tree.areas.filter((a) => a.kind === kind);
      const hiddenSomewhere = areas.some((a) =>
        tree.missions.some((m) => !isAreaVisible(tree, a, m.slug)),
      );
      const shownLater = areas.some((a) =>
        tree.missions.some((m) => isAreaVisible(tree, a, m.slug)),
      );
      expect(hiddenSomewhere && shownLater).toBe(true);
    },
  );

  it("the sweeps' views carry names to hide: sheets exist for every kind", () => {
    for (const curated of [tree, real]) {
      const kinds = new Set(
        curated.areas.flatMap((a) =>
          curated.missions.map(
            (m) => areaSheet(curated, m.slug, none, a.slug)?.kind,
          ),
        ),
      );
      expect([...kinds].filter(Boolean).sort()).toEqual([
        "county",
        "district",
        "region",
      ]);
    }
  });

  it("a later-visible area is named the moment it is reached, so the sweep can fail", () => {
    // d1 (m6) is a hidden district at m5 and named on r2's sheet at m6.
    expect(JSON.stringify(areaSheet(tree, "m5", none, "r2"))).not.toContain(
      "District One",
    );
    expect(JSON.stringify(areaSheet(tree, "m6", none, "r2"))).toContain(
      "District One",
    );
  });
});
