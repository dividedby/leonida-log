import { isDeepStrictEqual } from "node:util";
import { describe, expect, it } from "vitest";
import { loadCurated } from "./curated-load";
import { parseCurated, type CuratedData } from "./curated";
import { mapView } from "./map";
import { normalizeQuery, searchView, type SearchView } from "./search";
import { type FixtureRaw } from "./test-fixtures/curated";
import { treeRaw } from "./test-fixtures/tree";

type Obj = Record<string, unknown>;

/**
 * The tree fixture with distinct text, so each entry is found by its own
 * words. At m3 the visible entries are items a, b, c, f, g, h, optionals o1 to
 * o3 and areas c1, r1, d2, d3; items d, e, i, j, optional o4 and areas r2, d1,
 * c2, r3, d4 are hidden. a, b, c and o1 carry areas as in the tree fixture.
 */
function searchRaw(): FixtureRaw {
  const raw = treeRaw();
  const entries = (list: Obj[], id: string) => {
    const found = list.find((e) => e.id === id || e.slug === id);
    if (!found) throw new Error(`no fixture entry ${id}`);
    return found;
  };
  const items = Object.values(raw.itemFiles).flatMap((f) => f.items);
  const edit = (id: string, fields: Obj) =>
    Object.assign(entries(items, id), fields);
  edit("a", {
    title: "Déjà Vu Bike",
    category: "Vehicles",
    how_to: "Collect it from the boardwalk shop.",
    location: "Boardwalk end",
  });
  edit("b", {
    title: "Neon Sign",
    category: "Money",
    how_to: "Smash it before the heist.",
  });
  edit("c", {
    title: "Plain Thing",
    how_to: "Talk to the barman.",
    location: "Docks",
  });
  edit("d", {
    title: "Secret Stash",
    how_to: "Dig behind the lighthouse.",
    location: "Lighthouse cove",
  });
  edit("e", { title: "Gold Teeth", how_to: "Visit the dentist." });
  edit("i", { title: "Hidden Statue", how_to: "Climb the plinth." });
  edit("j", { title: "Late Bloomer", how_to: "Water the orchid." });
  entries(raw.missions.missions, "o1").title = "Wedding Crashers";
  entries(raw.missions.missions, "o4").title = "Midnight Swim";
  const areas = raw.areas.areas;
  entries(areas, "r1").aliases = ["Sunset Strip"];
  entries(areas, "r2").aliases = ["Crimson Bay"];
  return raw;
}

const raw = searchRaw();
const fixture = parseCurated(raw);
const real = loadCurated();
const none = new Set<string>();

const rowIds = (view: SearchView) =>
  view.groups.flatMap((g) => g.rows.map((r) => r.id));
const areaSlugs = (view: SearchView) => view.areas.map((a) => a.slug);

describe("normalizeQuery", () => {
  it.each([
    ["Déjà  Vu", ["deja", "vu"]],
    ["  CAFÉ\tlatte ", ["cafe", "latte"]],
    ["co-op, heist!", ["co", "op", "heist"]],
    // An apostrophe joins: "dunk's" is one word, as the text is written.
    ["Dunk's Tips", ["dunks", "tips"]],
    ["Dunk’s", ["dunks"]],
  ])("%j gives %j", (query, words) => {
    expect(normalizeQuery(query)).toEqual(words);
  });
});

describe("searchView matching", () => {
  it.each([
    ["title", "plain", ["c"]],
    ["accents and case", "DEJA vu", ["a"]],
    ["how_to only", "barman", ["c"]],
    ["location only", "docks", ["c"]],
    ["a word fragment", "board", ["a"]],
    ["words across fields of one entry", "plain barman docks", ["c"]],
    ["words that no one entry has", "plain boardwalk", []],
    ["an optional mission's title", "wedding", ["o1"]],
  ])("%s: %j", (_name, query, ids) => {
    expect(rowIds(searchView(fixture, "m3", none, query)).sort()).toEqual(ids);
  });

  it("matches an area by name and by alias only", () => {
    expect(areaSlugs(searchView(fixture, "m3", none, "sunset"))).toEqual([
      "r1",
    ]);
    expect(areaSlugs(searchView(fixture, "m3", none, "region one"))).toEqual([
      "r1",
    ]);
    // Items placed in an area don't match the area's name.
    expect(rowIds(searchView(fixture, "m3", none, "sunset"))).toEqual([]);
  });

  it("lists areas in areas.yaml order and counts areas with rows", () => {
    const view = searchView(fixture, "m3", none, "o");
    expect(areaSlugs(view)).toEqual(
      fixture.areas
        .map((a) => a.slug)
        .filter((slug) => areaSlugs(view).includes(slug)),
    );
    expect(view.count).toBe(view.areas.length + rowIds(view).length);
  });

  it("takes an area's badge and link from the Map", () => {
    const view = searchView(fixture, "m3", none, "region one");
    const [area] = view.areas;
    const region = mapView(fixture, "m3", none).regions[0];
    expect(region.reached && region.badge).toBe(area.badge);
    expect(area).toMatchObject({
      slug: "r1",
      name: "Region One",
      href: "/map/r1",
    });
    const ticked = searchView(fixture, "m3", new Set(["a"]), "region one");
    expect(ticked.areas[0].badge).toBe(area.badge - 1);
  });

  it("groups rows in category order, optional missions last, with done and total", () => {
    const view = searchView(fixture, "m3", new Set(["a", "o1"]), "e");
    expect(view.groups.map((g) => g.category)).toEqual([
      "Vehicles",
      "Money",
      "General",
      "optional",
    ]);
    expect(view.groups.map((g) => g.label)).toEqual([
      "Vehicles",
      "Money",
      "General",
      "Optional missions",
    ]);
    const done = Object.fromEntries(
      view.groups.map((g) => [g.category, [g.done, g.total]]),
    );
    expect(done.Vehicles).toEqual([1, 1]);
    expect(done.optional).toEqual([1, 1]);
  });

  it("shows a ticked visible item as done, with no chips", () => {
    const open = searchView(fixture, "m2", none, "neon").groups[0].rows[0];
    expect(open).toMatchObject({ id: "b", checked: false });
    expect(open.chips.length).toBeGreaterThan(0);
    const ticked = searchView(fixture, "m2", new Set(["b"]), "neon");
    expect(ticked.groups[0].rows[0]).toMatchObject({
      id: "b",
      checked: true,
      chips: [],
    });
    expect(ticked.groups[0]).toMatchObject({ done: 1, total: 1 });
  });

  it("builds rows as the checklist does, with a visible area tag", () => {
    const [row] = searchView(fixture, "m3", none, "deja").groups[0].rows;
    expect(row).toMatchObject({
      id: "a",
      title: "Déjà Vu Bike",
      href: "/checklist/item/a",
      area: { slug: "r1", name: "Region One" },
    });
  });

  it("leaves hidden entries out and ignores ticks on them", () => {
    const hiddenTicks = new Set(["d", "e", "o4"]);
    for (const query of ["lighthouse", "midnight", "crimson", "dentist"]) {
      const view = searchView(fixture, "m3", hiddenTicks, query);
      expect(view).toEqual({
        query,
        count: 0,
        areas: [],
        groups: [],
      });
    }
    // Once reached, the same entries are found.
    expect(rowIds(searchView(fixture, "m5", none, "lighthouse"))).toEqual([
      "d",
    ]);
    expect(rowIds(searchView(fixture, "m5", none, "midnight"))).toEqual(["o4"]);
    expect(areaSlugs(searchView(fixture, "m5", none, "crimson"))).toEqual([
      "r2",
    ]);
  });

  it("finds a closed optional mission, disabled until ticked", () => {
    // o1 closes at m3: standing on m3 it is closed.
    const closed = searchView(fixture, "m3", none, "wedding").groups[0].rows[0];
    expect(closed).toMatchObject({ id: "o1", disabled: true });
    const ticked = searchView(fixture, "m3", new Set(["o1"]), "wedding");
    expect(ticked.groups[0].rows[0]).toMatchObject({
      checked: true,
      disabled: false,
    });
  });
});

describe("searchView empty and capped queries", () => {
  it.each(["", "   ", "?! - .", "\n\t"])("%j gives an empty view", (query) => {
    expect(searchView(fixture, "m3", none, query)).toEqual({
      query,
      count: 0,
      areas: [],
      groups: [],
    });
  });

  it("cuts the query at 100 characters before normalising", () => {
    const padded = "neon" + " ".repeat(96) + "zzz";
    const view = searchView(fixture, "m3", none, padded);
    expect(view.query).toHaveLength(100);
    expect(rowIds(view)).toEqual(["b"]);
    // Without the cap the second word would rule it out.
    expect(rowIds(searchView(fixture, "m3", none, "neon zzz"))).toEqual([]);
  });
});

/**
 * ADR 0015: the same data with every hidden thing removed. Hidden items,
 * unopened optional missions and unreached areas go; every main mission stays
 * because countdowns and "Soon lost" chips on visible rows are computed from
 * them. Written against orders directly, not the gates it checks.
 */
function withoutHidden(data: CuratedData, current: string): CuratedData {
  const order = new Map(data.missions.map((m) => [m.slug, m.order]));
  const at = order.get(current)!;
  const reached = (mission: string) => order.get(mission)! <= at;
  return {
    ...data,
    items: data.items.filter((i) => reached(i.visible_after_mission)),
    optionalMissions: data.optionalMissions.filter((o) => o.opensOrder <= at),
    areas: data.areas.filter((a) => reached(a.visible_after_mission)),
  };
}

const NONSENSE = ["qzxjv", "zzzz zzzz", "xyzzy plugh"];
const COMMON = ["the", "car", "a", "e", "to do", "o"];

/** Every query ADR 0015 lists for one current mission, plus the hidden text's own words. */
function leakQueries(data: CuratedData, current: string): string[] {
  const at = data.missions.find((m) => m.slug === current)!.order;
  const hiddenItems = data.items.filter(
    (i) =>
      data.missions.find((m) => m.slug === i.visible_after_mission)!.order > at,
  );
  const hiddenOptionals = data.optionalMissions.filter(
    (o) => o.opensOrder > at,
  );
  const hiddenAreas = data.areas.filter(
    (a) =>
      data.missions.find((m) => m.slug === a.visible_after_mission)!.order > at,
  );
  const later = data.missions.filter((m) => m.order > at);
  return [
    ...hiddenItems.flatMap((i) => [i.title, i.how_to, i.location ?? ""]),
    ...hiddenOptionals.map((o) => o.title),
    ...hiddenAreas.flatMap((a) => [a.name, ...(a.aliases ?? [])]),
    ...later.map((m) => m.title),
    ...NONSENSE,
    ...COMMON,
  ].filter((q) => q.trim() !== "");
}

/** Ids from a mix of hidden and visible entries, as ticks left from an earlier position. */
function mixedChecked(data: CuratedData): Set<string> {
  const ids = [
    ...data.items.map((i) => i.id),
    ...data.optionalMissions.map((o) => o.slug),
  ];
  return new Set(ids.filter((_, index) => index % 3 !== 1));
}

function leaks(data: CuratedData, checked: Set<string>): string[] {
  const failures: string[] = [];
  for (const { slug: current } of data.missions) {
    const trimmed = withoutHidden(data, current);
    for (const query of new Set(leakQueries(data, current))) {
      const full = searchView(data, current, checked, query);
      const bare = searchView(trimmed, current, checked, query);
      if (!isDeepStrictEqual(full, bare)) {
        failures.push(`${current}: ${JSON.stringify(query)}`);
      }
    }
  }
  return failures;
}

describe("search is no oracle (ADR 0015)", () => {
  it("withoutHidden drops what is hidden and keeps every main mission", () => {
    const trimmed = withoutHidden(fixture, "m3");
    expect(trimmed.items.map((i) => i.id)).toEqual([
      "a",
      "b",
      "c",
      "f",
      "g",
      "h",
    ]);
    expect(trimmed.optionalMissions.map((o) => o.slug)).toEqual([
      "o1",
      "o2",
      "o3",
    ]);
    expect(trimmed.areas.map((a) => a.slug)).toEqual(["r1", "c1", "d2", "d3"]);
    expect(trimmed.missions).toEqual(fixture.missions);
  });

  it.each([
    ["the fixture", fixture],
    ["the real data", real],
  ])("on %s, the ticks include hidden ids", (_n, data) => {
    const checked = mixedChecked(data);
    const holdsHidden = data.missions.some(({ slug }) => {
      const visible = withoutHidden(data, slug);
      const shown = new Set([
        ...visible.items.map((i) => i.id),
        ...visible.optionalMissions.map((o) => o.slug),
      ]);
      return [...checked].some((id) => !shown.has(id));
    });
    expect(holdsHidden).toBe(true);
  });

  it.each([
    ["the fixture", fixture],
    ["the real data", real],
  ])(
    "on %s, full data equals data with every hidden thing removed",
    (_n, data) => {
      for (const checked of [mixedChecked(data), none]) {
        expect(leaks(data, checked)).toEqual([]);
      }
    },
    // Sweeps every mission of the real data twice; about 5 s on CI.
    30_000,
  );
});
