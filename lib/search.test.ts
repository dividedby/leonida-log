import { isDeepStrictEqual } from "node:util";
import { describe, expect, it } from "vitest";
import { loadCurated } from "./curated-load";
import { parseCurated, PLACES_KIND_ORDER, type CuratedData } from "./curated";
import type { SpoilerMode } from "./db/schema";
import { mapView } from "./map";
import {
  MAX_QUERY_LENGTH,
  missKey,
  normalizeQuery,
  searchMatch,
  searchRender,
  searchView,
  type SearchView,
} from "./search";
import {
  addSections,
  addSpots,
  type FixtureRaw,
} from "./test-fixtures/curated";
import {
  bannedAt,
  leakQueries,
  mixedChecked,
  mixedFound,
  withoutHidden,
} from "./test-fixtures/hidden";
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
  // Aliases (ADR 0020): visible and hidden, on items, optionals and POIs.
  edit("a", { aliases: ["Two Wheeler"] });
  edit("d", { aliases: ["Moonlit Dig"] });
  edit("e", { aliases: ["Dental Plan"] });
  entries(raw.missions.missions, "o1").aliases = ["Vows Party"];
  entries(raw.missions.missions, "o4").aliases = ["Midnight Dip"];
  const pois = raw.pois.pois;
  entries(pois, "lm1").aliases = ["Quiet Spot"];
  entries(pois, "p2").aliases = ["Sweat Cave"];
  entries(pois, "ee1").aliases = ["Secret Tune Spot"];
  // Main missions (ADR 0020, amended 2026-12-04): m1 and m2 are a parallel
  // group, so m2 is later than m1 though they can be played in either order.
  // At m3 the reached ones are m1 to m3; m4 is later in the opened chapter, m5
  // and m7 are in a chapter not yet reached.
  const mains = raw.missions.missions;
  Object.assign(entries(mains, "m1"), {
    description: "Open the boatyard gate before dawn.",
    aliases: ["Gate Duty"],
    parallel_group: "opening-pair",
  });
  Object.assign(entries(mains, "m2"), {
    description: "Meet the courier at the old pier.",
    aliases: ["Courier Run"],
    parallel_group: "opening-pair",
  });
  Object.assign(entries(mains, "m3"), {
    description: "Fetch the crate from the ferry.",
    aliases: ["Crate Duty"],
  });
  Object.assign(entries(mains, "m4"), {
    description: "Follow the foreman across the salt flats.",
    aliases: ["Salt Flat Chase"],
  });
  Object.assign(entries(mains, "m5"), {
    description: "Deliver the parcel to the quarry office.",
    aliases: ["Quarry Errand"],
  });
  Object.assign(entries(mains, "m7"), {
    description: "Escort the singer through the festival.",
    aliases: ["Festival Escort"],
  });
  return raw;
}

const raw = searchRaw();
const fixture = parseCurated(raw);
const real = loadCurated();
const none = new Set<string>();

const rowIds = (view: SearchView) =>
  view.groups.flatMap((g) => g.rows.map((r) => r.id));
const areaSlugs = (view: SearchView) => view.areas.map((a) => a.slug);
const poiIds = (view: SearchView) => view.pois.map((p) => p.id);
const missionTitles = (view: SearchView) => view.missions.map((m) => m.title);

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

describe("missKey", () => {
  it.each([
    ["Déjà  Vu", "deja vu"],
    ["  Dunk's\tTips!! ", "dunks tips"],
    ["co-op, heist", "co op heist"],
  ])("%j is %j: the normalised words joined by one space", (query, key) => {
    expect(missKey(query)).toBe(key);
  });

  it.each(["", "   ", "?!"])("gives null for %j", (query) => {
    expect(missKey(query)).toBeNull();
  });

  it("keys the first 100 characters only", () => {
    const head = "a".repeat(MAX_QUERY_LENGTH - 3);
    expect(missKey(`${head} bb cc dd`)).toBe(`${head} bb`);
    expect(missKey("x".repeat(500))).toBe("x".repeat(MAX_QUERY_LENGTH));
  });

  it("is the same shape for a hidden title and for nonsense", () => {
    expect(missKey("Hidden Title")).toBe("hidden title");
    expect(missKey("zzzz qqqq")).toBe("zzzz qqqq");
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
    expect(view.count).toBe(
      view.areas.length +
        view.pois.length +
        view.missions.length +
        rowIds(view).length,
    );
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
        pois: [],
        groups: [],
        spots: [],
        missions: [],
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

describe("searchView aliases (ADR 0020)", () => {
  it("gives the same row for an alias as for the title", () => {
    const byAlias = searchView(fixture, "m3", none, "two wheeler");
    expect(rowIds(byAlias)).toEqual(["a"]);
    expect(byAlias.groups).toEqual(
      searchView(fixture, "m3", none, "deja vu").groups,
    );
    expect(byAlias.count).toBe(1);
    // The row shows no alias and no "matched on" hint.
    expect(JSON.stringify(byAlias.groups)).not.toMatch(/two wheeler/i);
  });

  it("matches an optional mission's alias with the same row as its title", () => {
    const byAlias = searchView(fixture, "m3", none, "vows party");
    expect(rowIds(byAlias)).toEqual(["o1"]);
    expect(byAlias.groups).toEqual(
      searchView(fixture, "m3", none, "wedding").groups,
    );
  });

  it("finds a real optional mission by the name a guide uses, once it opens", () => {
    // ufo-abduction opens after What's in the Bag.
    expect(
      rowIds(searchView(real, "whats-in-the-bag", none, "alien dreams")),
    ).toEqual(["ufo-abduction"]);
    expect(searchView(real, "discharge-time", none, "alien dreams").count).toBe(
      0,
    );
  });

  it("ANDs alias words with the entry's other fields", () => {
    expect(
      rowIds(searchView(fixture, "m3", none, "wheeler boardwalk")),
    ).toEqual(["a"]);
    expect(rowIds(searchView(fixture, "m3", none, "wheeler docks"))).toEqual(
      [],
    );
  });

  it("finds every entry that shares an alias", () => {
    const shared = searchRaw();
    const found = Object.values(shared.itemFiles).flatMap((f) => f.items);
    for (const id of ["b", "c"]) {
      found.find((i) => i.id === id)!.aliases = ["The Laptop"];
    }
    const data = parseCurated(shared);
    expect(rowIds(searchView(data, "m3", none, "the laptop")).sort()).toEqual([
      "b",
      "c",
    ]);
  });

  it.each([
    ["an item", "moonlit dig", "m3", "m5", "d"],
    ["an item at its own gate", "dental plan", "m5", "m7", "e"],
    ["an optional mission", "midnight dip", "m3", "m5", "o4"],
  ])(
    "does not match a hidden %s's alias until it shows",
    (_n, q, early, late, id) => {
      expect(searchView(fixture, early, none, q)).toEqual({
        query: q,
        count: 0,
        areas: [],
        pois: [],
        groups: [],
        spots: [],
        missions: [],
      });
      expect(rowIds(searchView(fixture, late, none, q))).toEqual([id]);
    },
  );
});

describe("searchView POIs (ADR 0020)", () => {
  it.each([
    ["name", "place lm1"],
    ["alias", "quiet spot"],
    ["description", "quiet corner"],
  ])("matches a visible POI by its %s", (_n, query) => {
    const view = searchView(fixture, "m3", none, query);
    expect(poiIds(view)).toEqual(["lm1"]);
    expect(view.count).toBe(1);
    expect(view.areas).toEqual([]);
    expect(view.groups).toEqual([]);
  });

  it.each([
    ["a training place", "place p1", "Training · Strength · $100"],
    ["a shop", "place sh1", "Shop · Clothing"],
    ["a safehouse", "place sf1", "Safehouse"],
    ["a landmark", "place lm1", "Landmark"],
  ])("says what %s is, kind first", (_n, query, detail) => {
    expect(searchView(fixture, "m3", none, query).pois[0].detail).toBe(detail);
  });

  it("keeps an unfound egg's description for its spoiler bar and drops any other", () => {
    const [egg] = searchView(fixture, "m7", none, "hidden tune").pois;
    expect(egg).toMatchObject({
      spoilered: true,
      detail: "Easter egg",
      description: "A hidden tune plays here.",
    });
    const [landmark] = searchView(fixture, "m3", none, "quiet corner").pois;
    expect(landmark).not.toHaveProperty("description");
  });

  it("builds the Places screen's row, with the area tag", () => {
    const [row] = searchView(fixture, "m3", none, "place p1").pois;
    expect(row).toMatchObject({
      id: "p1",
      name: "Place p1",
      kind: "training",
      area: { slug: "r1", name: "Region One" },
      detail: "Training · Strength · $100",
    });
    expect(row).not.toHaveProperty("found");
  });

  it("does not match a POI by its area's name", () => {
    expect(poiIds(searchView(fixture, "m3", none, "region one"))).toEqual([]);
  });

  it.each([
    ["by name", "place ee1"],
    ["by alias", "secret tune"],
    ["by description", "hidden tune"],
    ["by id", "ee1"],
  ])("does not match a hidden POI %s", (_n, query) => {
    // ee1 shows at m7; its stored found mark at m3 changes nothing.
    for (const found of [none, new Set(["ee1", "sh2", "p2"])]) {
      expect(searchView(fixture, "m3", none, query, found)).toEqual({
        query,
        count: 0,
        areas: [],
        pois: [],
        groups: [],
        spots: [],
        missions: [],
      });
    }
  });

  it("lists places by kind, then file order", () => {
    // At m5 every POI but vp1 (m6) and ee1 (m7) shows.
    const ids = poiIds(searchView(fixture, "m5", none, "place"));
    const kindOf = (id: string) => fixture.pois.find((p) => p.id === id)!.kind;
    const expected = PLACES_KIND_ORDER.flatMap((kind) =>
      fixture.pois.filter((p) => p.kind === kind).map((p) => p.id),
    ).filter((id) => !["vp1", "ee1"].includes(id));
    expect(ids).toEqual(expected);
    expect(ids.map(kindOf)).toEqual(
      expect.arrayContaining(["landmark", "training", "shop", "activity"]),
    );
  });

  it("finds a closed POI, without chips", () => {
    // ac1 closes at m4.
    const open = searchView(fixture, "m3", none, "place ac1").pois[0];
    expect(open.chips.length).toBeGreaterThan(0);
    const closed = searchView(fixture, "m5", none, "place ac1").pois[0];
    expect(closed).toMatchObject({ id: "ac1", chips: [] });
  });

  it("counts areas, places and rows together", () => {
    const view = searchView(fixture, "m3", none, "o");
    expect(view.pois.length).toBeGreaterThan(0);
    expect(view.count).toBe(
      view.areas.length +
        view.pois.length +
        view.missions.length +
        rowIds(view).length,
    );
  });

  it("keeps an unfound easter egg behind the spoiler bar, and shows a found one plainly", () => {
    const unfound = searchView(fixture, "m7", none, "hidden tune").pois[0];
    expect(unfound).toMatchObject({
      id: "ee1",
      found: false,
      spoilered: true,
      accessibleName: "Easter egg",
    });
    const found = searchView(
      fixture,
      "m7",
      none,
      "hidden tune",
      new Set(["ee1"]),
    ).pois[0];
    expect(found).toMatchObject({
      found: true,
      spoilered: false,
      accessibleName: "Place ee1",
    });
    const open = searchView(fixture, "m7", none, "hidden tune", none, "open")
      .pois[0];
    expect(open).toMatchObject({ found: false, spoilered: false });
  });

  it("reads found marks on visible discovery POIs only", () => {
    const marks = new Set(["lm1", "p1", "ee1"]);
    const [lm1] = searchView(fixture, "m3", none, "place lm1", marks).pois;
    expect(lm1).toMatchObject({ id: "lm1", found: true });
    // A service POI keeps no mark, found or not.
    const [p1] = searchView(fixture, "m3", none, "place p1", marks).pois;
    expect(p1).not.toHaveProperty("found");
  });
});

describe("searchView main missions (ADR 0020, amended 2026-12-04)", () => {
  // The search fixture's main missions: m1 and m2 are one parallel group, m3 is
  // the gate. Reached at m3: m1 to m3. m4 is later in the opened chapter; m5
  // and m7 are in a chapter not yet reached.

  it.each([
    ["title", "mission m2"],
    ["description", "courier pier"],
    ["alias", "courier run"],
  ])(
    "matches a reached mission by its %s, as title and description",
    (_n, q) => {
      const view = searchView(fixture, "m3", none, q);
      expect(missionTitles(view)).toEqual(["Mission m2"]);
      expect(view.missions[0].description).toBe(
        "Meet the courier at the old pier.",
      );
      expect(view.count).toBe(1);
      expect(view.areas).toEqual([]);
      expect(view.groups).toEqual([]);
    },
  );

  it("matches the current mission, and shows no alias on its row", () => {
    const view = searchView(fixture, "m3", none, "crate duty");
    expect(view.missions).toEqual([
      {
        order: 3,
        title: "Mission m3",
        description: "Fetch the crate from the ferry.",
      },
    ]);
    expect(JSON.stringify(view.missions)).not.toMatch(/crate duty/i);
  });

  it("lists matches in story order, and counts them in the header", () => {
    const view = searchView(fixture, "m3", none, "the");
    expect(view.missions.map((m) => m.order)).toEqual([1, 2, 3]);
    expect(view.count).toBe(
      view.areas.length +
        view.pois.length +
        view.missions.length +
        rowIds(view).length,
    );
  });

  it("ANDs the words across a mission's title, description and aliases", () => {
    expect(
      missionTitles(searchView(fixture, "m3", none, "m2 courier")),
    ).toEqual(["Mission m2"]);
    expect(searchView(fixture, "m3", none, "m1 courier").count).toBe(0);
  });

  it("gives a reached mission with no description a title-only row", () => {
    const bareRaw = treeRaw();
    delete bareRaw.missions.missions.find((m) => m.slug === "m2")!.description;
    const bare = parseCurated(bareRaw);
    expect(searchView(bare, "m3", none, "mission m2").missions).toEqual([
      { order: 2, title: "Mission m2", description: null },
    ]);
  });

  it.each([
    [
      "a later mission in the same parallel group, by title",
      "m1",
      "mission m2",
    ],
    ["its description", "m1", "courier pier"],
    ["its alias", "m1", "courier run"],
    ["the next mission, by alias", "m2", "crate duty"],
    [
      "a later mission in the opened chapter, by description",
      "m3",
      "salt flats",
    ],
    ["its alias", "m3", "salt flat chase"],
    ["a mission in a chapter not yet reached, by title", "m3", "mission m5"],
    ["its description", "m3", "quarry office"],
    ["its alias", "m3", "quarry errand"],
    ["the last mission's alias", "m4", "festival escort"],
  ])("does not match %s at %s: %j", (_n, current, q) => {
    expect(searchView(fixture, current, none, q)).toEqual({
      query: q,
      count: 0,
      areas: [],
      pois: [],
      groups: [],
      spots: [],
      missions: [],
    });
  });

  it("finds a mission's alias once it is reached, and at every position after", () => {
    for (const [current, alias] of [
      ["m1", "gate duty"],
      ["m2", "courier run"],
      ["m4", "salt flat chase"],
      ["m5", "quarry errand"],
      ["m8", "festival escort"],
    ]) {
      expect(searchView(fixture, current, none, alias).missions).toHaveLength(
        1,
      );
    }
    // A later mission stays unmatched at every position before it.
    for (const current of ["m1", "m2", "m3", "m4", "m5", "m6"]) {
      expect(searchView(fixture, current, none, "festival escort").count).toBe(
        0,
      );
    }
  });

  it("finds the real clean-up mission by the in-game objective once reached, not before", () => {
    const query = "find donnie's package";
    const view = searchView(real, "clean-up-after-donnie", none, query);
    expect(view.missions).toEqual([
      {
        order: expect.any(Number),
        title: "Clean Up After Donnie",
        description:
          "A package Donnie is waiting on has gone missing by the river, and Jason has to track it down.",
      },
    ]);
    expect(view.count).toBe(1);
    // buck-me is before it in the list and in its parallel group: not reached.
    expect(searchView(real, "buck-me", none, query).count).toBe(0);
    expect(searchView(real, "coming-home", none, "donnies package").count).toBe(
      0,
    );
    expect(
      searchView(real, "down-to-earth", none, query).missions,
    ).toHaveLength(1);
  });

  it("does not match a mission by its chapter's name", () => {
    expect(searchView(fixture, "m3", none, "first chapter").missions).toEqual(
      [],
    );
    expect(
      searchView(real, "clean-up-after-donnie", none, "just like paradise")
        .missions,
    ).toEqual([]);
  });
});

describe("searchView empty and capped queries", () => {
  it.each(["", "   ", "?! - .", "\n\t"])("%j gives an empty view", (query) => {
    expect(searchView(fixture, "m3", none, query)).toEqual({
      query,
      count: 0,
      areas: [],
      pois: [],
      groups: [],
      spots: [],
      missions: [],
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

type Pass = [checked: Set<string>, found: Set<string>, mode: SpoilerMode];

/**
 * Every mission and leak query on the full data and on the data with nothing
 * hidden, under each pass of ticks, found marks and spoiler mode. A query
 * matches once per data set and renders once per pass: the match reads none of
 * the three.
 */
function leakPasses(data: CuratedData, passes: Pass[]): string[] {
  const failures: string[] = [];
  for (const { slug: current } of data.missions) {
    const trimmed = withoutHidden(data, current);
    for (const query of new Set(leakQueries(data, current))) {
      const full = searchMatch(data, current, query);
      const bare = searchMatch(trimmed, current, query);
      for (const [checked, found, mode] of passes) {
        const a = searchRender(data, current, full, checked, found, mode);
        const b = searchRender(trimmed, current, bare, checked, found, mode);
        if (!isDeepStrictEqual(a, b)) {
          failures.push(`${current}: ${JSON.stringify(query)} (${mode})`);
        }
      }
    }
  }
  return failures;
}

function leaks(
  data: CuratedData,
  checked: Set<string>,
  found: Set<string>,
  mode: SpoilerMode,
): string[] {
  return leakPasses(data, [[checked, found, mode]]);
}

describe("search is no oracle (ADR 0015)", () => {
  it("withoutHidden drops what is hidden and keeps later missions and chapters as bare structure", () => {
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
    // Later missions and chapters keep order and chapter order; their titles
    // and slugs are replaced, everywhere a slug appears.
    const chapterOrder = new Map(
      fixture.chapters.map((c) => [c.slug, c.order]),
    );
    const reachedChapter = chapterOrder.get(
      fixture.missions.find((m) => m.order === 3)!.chapter,
    )!;
    const slugOf = (slug: string) => {
      const m = fixture.missions.find((x) => x.slug === slug);
      if (m) return m.order <= 3 ? slug : `mission-${m.order}`;
      const c = chapterOrder.get(slug);
      if (c !== undefined) return c <= reachedChapter ? slug : `chapter-${c}`;
      return slug;
    };
    expect(trimmed.missions).toEqual(
      fixture.missions.map((m) =>
        m.order <= 3
          ? m
          : {
              ...m,
              slug: slugOf(m.slug),
              chapter: slugOf(m.chapter),
              title: `Mission ${m.order}`,
              description: null,
              aliases: undefined,
            },
      ),
    );
    // A reached mission keeps its description and aliases, a later one has
    // neither (ADR 0020, amended 2026-12-04).
    expect(trimmed.missions[0]).toMatchObject({
      description: "Open the boatyard gate before dawn.",
      aliases: ["Gate Duty"],
    });
    for (const later of trimmed.missions.filter((m) => m.order > 3)) {
      expect(later.description).toBeNull();
      expect(later).not.toHaveProperty("aliases", expect.anything());
    }
    expect(trimmed.chapters.map((c) => [c.slug, c.title])).toEqual(
      fixture.chapters.map((c) =>
        c.order <= reachedChapter
          ? [c.slug, c.title]
          : [`chapter-${c.order}`, `Chapter ${c.order}`],
      ),
    );
    // No later mission or chapter slug is left anywhere in the reference.
    const laterSlugs = [
      ...fixture.missions.filter((m) => m.order > 3).map((m) => m.slug),
      ...fixture.chapters
        .filter((c) => c.order > reachedChapter)
        .map((c) => c.slug),
    ];
    expect(laterSlugs.length).toBeGreaterThan(0);
    const text = JSON.stringify(trimmed);
    for (const slug of laterSlugs) expect(text).not.toContain(`"${slug}"`);
    // Gates up to the next one keep their text; later gates keep order only.
    const next = fixture.gates.find((g) => g.order >= 3)!.order;
    expect(fixture.gates.some((g) => g.order > next)).toBe(true);
    trimmed.gates.forEach((g, i) => {
      const original = fixture.gates[i];
      expect([g.mission, g.order]).toEqual([
        slugOf(original.mission),
        original.order,
      ]);
      if (g.order <= next)
        expect(g).toEqual({ ...original, mission: g.mission });
      else {
        expect(g.lost).toEqual(
          original.lost.map((_, j) => `Lost ${g.order}.${j + 1}`),
        );
        expect(g.sources.map((s) => s.title)).toEqual(
          original.sources.map((_, j) => `Source ${g.order}.${j + 1}`),
        );
      }
    });
    expect(trimmed.trophies).toEqual([]);
    expect(trimmed.training).toEqual({ rules: [], challenges: [] });
    expect(trimmed.collectibles).toEqual([]);
  });

  it("withoutHidden keeps the visible POIs and removes the hidden ones, renaming a later lost_at_mission", () => {
    // At m3: p1, sh1, lm1 (m1), ac1 (m2, lost at m4) and sf1 (m3) show; p2, sh2,
    // sv1 (m5), vp1 (m6) and ee1 (m7) are hidden.
    const trimmed = withoutHidden(fixture, "m3");
    expect(trimmed.pois.map((p) => p.id)).toEqual([
      "p1",
      "sh1",
      "sf1",
      "ac1",
      "lm1",
    ]);
    // Everything else of a visible POI is kept, its description included.
    expect(trimmed.pois.find((p) => p.id === "lm1")).toEqual(
      fixture.pois.find((p) => p.id === "lm1"),
    );
    // m4 is a later mission at m3, so its slug is renamed; no real slug is left.
    expect(trimmed.pois.find((p) => p.id === "ac1")?.lost_at_mission).toBe(
      "mission-4",
    );
    expect(JSON.stringify(trimmed.pois)).not.toContain('"m4"');
    // Once the closing mission is reached it keeps its own slug.
    expect(
      withoutHidden(fixture, "m4").pois.find((p) => p.id === "ac1")
        ?.lost_at_mission,
    ).toBe("m4");
    // A POI whose own gate is reached but whose area is not stays out.
    const early = structuredClone(fixture);
    early.pois.find((p) => p.id === "lm1")!.area = "r2";
    expect(withoutHidden(early, "m3").pois.map((p) => p.id)).not.toContain(
      "lm1",
    );
  });

  it("probes every hidden POI's name, description and id, and no visible POI's", () => {
    // At m3: easter egg ee1 (m7, description) and shop sh2 (m5) are hidden;
    // landmark lm1 (m1, description) is visible.
    const queries = leakQueries(fixture, "m3");
    for (const probe of [
      "Place ee1",
      "A hidden tune plays here.",
      "ee1",
      "Place sh2",
      "sh2",
    ]) {
      expect(queries).toContain(probe);
    }
    expect(queries).not.toContain("Place lm1");
    expect(queries).not.toContain("A quiet corner worth a look.");
    // A POI hidden only by its area is probed too, and banned on a page.
    const inLaterArea = structuredClone(fixture);
    inLaterArea.pois.find((p) => p.id === "lm1")!.area = "r2";
    expect(leakQueries(inLaterArea, "m3")).toContain("Place lm1");
    expect(bannedAt(inLaterArea, "m3")).toContainEqual(["poi", "Place lm1"]);
  });

  it("withoutHidden keeps the aliases of what it keeps and drops those of what it removes", () => {
    // At m3: item a, optional o1 and POI lm1 show; items d (m5) and e (m7),
    // optional o4 (opens m5) and POIs p2 (m5) and ee1 (m7) are hidden.
    const trimmed = withoutHidden(fixture, "m3");
    expect(trimmed.items.find((i) => i.id === "a")?.aliases).toEqual([
      "Two Wheeler",
    ]);
    expect(
      trimmed.optionalMissions.find((o) => o.slug === "o1")?.aliases,
    ).toEqual(["Vows Party"]);
    expect(trimmed.pois.find((p) => p.id === "lm1")?.aliases).toEqual([
      "Quiet Spot",
    ]);
    const text = JSON.stringify(trimmed);
    for (const hidden of [
      "Moonlit Dig",
      "Dental Plan",
      "Midnight Dip",
      "Sweat Cave",
      "Secret Tune Spot",
    ]) {
      expect(text).not.toContain(hidden);
    }
  });

  it("probes every hidden alias of an item, optional mission, area and POI, and no visible one", () => {
    const queries = leakQueries(fixture, "m3");
    for (const probe of [
      "Moonlit Dig",
      "Dental Plan",
      "Midnight Dip",
      "Sweat Cave",
      "Secret Tune Spot",
      "Crimson Bay",
    ]) {
      expect(queries).toContain(probe);
    }
    for (const visible of ["Two Wheeler", "Vows Party", "Quiet Spot"]) {
      expect(queries).not.toContain(visible);
    }
  });

  it("bans every hidden alias on a page, and no visible one", () => {
    const banned = bannedAt(fixture, "m3");
    expect(banned).toEqual(
      expect.arrayContaining([
        ["item", "Moonlit Dig"],
        ["item", "Dental Plan"],
        ["optional", "Midnight Dip"],
        ["poi", "Sweat Cave"],
        ["poi", "Secret Tune Spot"],
        ["area", "Crimson Bay"],
      ]),
    );
    const texts = banned.map(([, t]) => t);
    for (const visible of ["Two Wheeler", "Vows Party", "Quiet Spot"]) {
      expect(texts).not.toContain(visible);
    }
    // Reached, an alias drops out of the bans.
    expect(bannedAt(fixture, "m5")).not.toContainEqual(["item", "Moonlit Dig"]);
    expect(bannedAt(fixture, "m5")).toContainEqual(["item", "Dental Plan"]);
  });

  it("empties romance and the criminal profile in the reference, which search never reads", () => {
    const trimmed = withoutHidden(fixture, "m3");
    expect(trimmed.romance).toEqual({
      levels: [],
      raises: [],
      lowers: [],
      stakes: {
        id: "",
        before_gate: "",
        lines: [],
        visible_after_mission: "",
        sources: [],
      },
    });
    expect(trimmed.criminalProfile).toEqual({ tiers: [] });
    // The stakes gate is a later mission's slug at m3: it must not survive.
    expect(JSON.stringify(trimmed)).not.toContain('"romance-stakes"');
  });

  it("probes every hidden romance and profile entry's text and id, and no visible entry's", () => {
    // At m3: raise 2 (m5), the stakes block (m5, two lines) and the Irredeemable
    // tier (m7) are hidden; the levels, raise 1, the lower and the other four
    // tiers (m1, m3) are visible.
    const queries = leakQueries(fixture, "m3");
    for (const probe of [
      "Rob a bank together.",
      "romance-raise-2",
      "romance raise 2",
      "Reach level three before the talk.",
      "Neglect costs one ending.",
      "romance-stakes",
      "romance stakes",
      "What moves you to Irredeemable.",
      "What Irredeemable does in play.",
      "profile-irredeemable",
      "profile irredeemable",
    ]) {
      expect(queries).toContain(probe);
    }
    for (const visible of [
      "Hold hands often.",
      "Ignore her texts.",
      "Summary of level 1.",
      "Meter three",
      "What moves you to Violent.",
      "profile-psycho",
      "romance-raise-1",
    ]) {
      expect(queries).not.toContain(visible);
    }
  });

  it("bans every hidden romance and profile entry's text and id on a page, and no visible entry's", () => {
    const at = (mission: string) => bannedAt(fixture, mission);
    expect(at("m3")).toEqual(
      expect.arrayContaining([
        ["romance", "Rob a bank together."],
        ["romance", "Reach level three before the talk."],
        ["romance", "Neglect costs one ending."],
        ["romance", "romance-stakes"],
        ["romance", "romance stakes"],
        ["profile", "What moves you to Irredeemable."],
        ["profile", "What Irredeemable does in play."],
        ["profile", "profile-irredeemable"],
      ]),
    );
    const visible = at("m3").filter(([kind]) =>
      ["romance", "profile"].includes(kind),
    );
    for (const text of [
      "Hold hands often.",
      "Ignore her texts.",
      "What moves you to Violent.",
      "Summary of level 1.",
    ]) {
      expect(visible.map(([, t]) => t)).not.toContain(text);
    }
    // Reached entries drop out: the stakes at m5, every tier at m7.
    expect(at("m5")).not.toContainEqual(["romance", "romance-stakes"]);
    expect(at("m5")).toContainEqual(["profile", "profile-irredeemable"]);
    expect(at("m7").filter(([kind]) => kind === "profile")).toEqual([]);
  });

  it("hides the stakes again once lost_at_mission is reached, in the bans and the probes", () => {
    const lines = ["Reach level three before the talk.", "romance-stakes"];
    for (const mission of ["m5", "m6"]) {
      const banned = bannedAt(fixture, mission).map(([, t]) => t);
      for (const text of lines) expect(banned, mission).not.toContain(text);
      expect(leakQueries(fixture, mission)).not.toEqual(
        expect.arrayContaining(lines),
      );
    }
    // The fixture's stakes are lost at m7.
    for (const mission of ["m7", "m8"]) {
      const banned = bannedAt(fixture, mission).map(([, t]) => t);
      for (const text of lines) expect(banned, mission).toContain(text);
      expect(leakQueries(fixture, mission)).toEqual(
        expect.arrayContaining(lines),
      );
    }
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
      // Ticks and found marks that also hold hidden ids, and none at all,
      // in both spoiler modes.
      const mixed = [mixedChecked(data), mixedFound(data)] as const;
      expect(
        leakPasses(data, [
          [...mixed, "safe"],
          [...mixed, "open"],
          [none, none, "safe"],
          [none, none, "open"],
        ]),
      ).toEqual([]);
    },
    // Sweeps every mission and leak query of the real data once per data set
    // and renders four passes from each match: about 4 s locally (69 s before
    // the match was shared and the gating memoised), about 8 s with the spot
    // count tripled. The limit is headroom for a loaded runner.
    120_000,
  );
});

describe("searchView spots (ADR 0023)", () => {
  // addSpots on the search fixture: at m6 every spot shows. sp1-01 "Behind the
  // old cannery, beneath a pier crane." (r1), sp1-02 "...flooded storm drain..."
  // (m3, r1), sp1-03 "...reef shelf..." (m5, r2), sp1-04 "...jetty..." (m6, d1);
  // sp2-01 (m2) and sp2-02 (m4) in r1; sp3 (m5) in r2.
  const spotsFixture = parseCurated(addSpots(searchRaw()));
  const spotIds = (view: SearchView) =>
    view.spots.map((g) => [g.id, g.rows.map((r) => r.id)]);

  it("matches a visible spot on its location, as a row under its set", () => {
    const view = searchView(spotsFixture, "m6", none, "cannery");
    expect(view.spots).toEqual([
      {
        id: "sp1",
        name: "Set sp1",
        href: "/more/collections/sp1",
        done: 0,
        total: 1,
        rows: [
          {
            id: "sp1-01",
            location: "Behind the old cannery, beneath a pier crane.",
            checked: false,
            area: { slug: "r1", name: "Region One" },
          },
        ],
      },
    ]);
    expect(view.count).toBe(1);
    expect(view.groups).toEqual([]);
  });

  it("matches every visible spot of a set on the set's name, grouped by set in collectibles order", () => {
    expect(spotIds(searchView(spotsFixture, "m6", none, "set sp"))).toEqual([
      ["sp1", ["sp1-01", "sp1-02", "sp1-03", "sp1-04"]],
      ["sp2", ["sp2-01", "sp2-02"]],
      ["sp3", ["sp3-01", "sp3-02"]],
    ]);
    expect(spotIds(searchView(spotsFixture, "m6", none, "set sp2"))).toEqual([
      ["sp2", ["sp2-01", "sp2-02"]],
    ]);
  });

  it("ANDs the words across a spot's location and its set's name", () => {
    expect(spotIds(searchView(spotsFixture, "m6", none, "sp1 jetty"))).toEqual([
      ["sp1", ["sp1-04"]],
    ]);
    expect(searchView(spotsFixture, "m6", none, "sp2 jetty").spots).toEqual([]);
  });

  it("counts ticked matches as done, and the spots in the header count", () => {
    const view = searchView(
      spotsFixture,
      "m6",
      new Set(["sp1-01", "sp1-04", "a"]),
      "set sp1",
    );
    expect(view.spots[0]).toMatchObject({ done: 2, total: 4 });
    expect(view.spots[0].rows.map((r) => r.checked)).toEqual([
      true,
      false,
      false,
      true,
    ]);
    const all = searchView(spotsFixture, "m6", none, "o");
    expect(all.count).toBe(
      all.areas.length +
        all.pois.length +
        all.missions.length +
        all.groups.reduce((n, g) => n + g.rows.length, 0) +
        all.spots.reduce((n, g) => n + g.rows.length, 0),
    );
    expect(all.spots.length).toBeGreaterThan(0);
  });

  it("leaves a spot hidden by its own gate, its area or its set unmatched, ticked or not", () => {
    const everything = mixedChecked(spotsFixture);
    for (const [mission, query] of [
      ["m2", "storm drain"],
      ["m4", "reef shelf"],
      ["m5", "jetty"],
      ["m4", "set sp3"],
      ["m4", "quarry gate"],
      ["m1", "bowling alley"],
    ]) {
      expect(
        searchView(spotsFixture, mission, everything, query),
        query,
      ).toEqual({
        query,
        count: 0,
        areas: [],
        pois: [],
        groups: [],
        spots: [],
        missions: [],
      });
    }
    expect(spotIds(searchView(spotsFixture, "m5", none, "reef shelf"))).toEqual(
      [["sp1", ["sp1-03"]]],
    );
  });

  it("does not match a spot by its area's name", () => {
    expect(searchView(spotsFixture, "m6", none, "district one").spots).toEqual(
      [],
    );
  });

  it("withoutHidden keeps a visible set's visible spots only, and no set without one", () => {
    // At m3: sp1 shows sp1-01 and sp1-02; sp2 shows sp2-01 (sp2-02 is m4);
    // sp3 is hidden until m5. s1 to s6 list no spots.
    const trimmed = withoutHidden(spotsFixture, "m3");
    expect(
      trimmed.collectibles.map((s) => [s.id, s.spots?.map((p) => p.id)]),
    ).toEqual([
      ["sp1", ["sp1-01", "sp1-02"]],
      ["sp2", ["sp2-01"]],
    ]);
    const text = JSON.stringify(trimmed);
    for (const hidden of ["sp1-03", "sp1-04", "sp2-02", "sp3", "reef shelf"]) {
      expect(text).not.toContain(hidden);
    }
    // A spot hidden only by its area stays out, though its own gate is reached.
    const early = structuredClone(spotsFixture);
    early.collectibles.find(
      (s) => s.id === "sp1",
    )!.spots![2].visible_after_mission = "m1";
    expect(
      withoutHidden(early, "m3").collectibles[0].spots?.map((p) => p.id),
    ).toEqual(["sp1-01", "sp1-02"]);
  });

  it("probes every hidden spot's location and id, and no visible spot's", () => {
    const queries = leakQueries(spotsFixture, "m3");
    for (const probe of [
      "Along the reef shelf past the red buoy.",
      "sp1-03",
      "sp1 03",
      "Under the jetty, facing the open water.",
      "Hanging above the marina fuel dock.",
      // A spot of a hidden set.
      "Carved into the west quarry gate.",
      "sp3-01",
      "Set sp3",
    ]) {
      expect(queries).toContain(probe);
    }
    for (const visible of [
      "Behind the old cannery, beneath a pier crane.",
      "sp1-01",
      "Inside the flooded storm drain below the overpass.",
      "sp2 01",
    ]) {
      expect(queries).not.toContain(visible);
    }
  });

  it("bans every hidden spot's location and id on a page, and no visible spot's", () => {
    const banned = bannedAt(spotsFixture, "m3");
    expect(banned).toEqual(
      expect.arrayContaining([
        ["spot", "Along the reef shelf past the red buoy."],
        ["spot", "sp1-03"],
        ["spot", "sp1 04"],
        ["spot", "Carved into the west quarry gate."],
        ["spot", "sp3-02"],
      ]),
    );
    const spotTexts = banned.filter(([k]) => k === "spot").map(([, t]) => t);
    expect(spotTexts).not.toContain("sp1-01");
    expect(spotTexts).not.toContain(
      "Behind the old cannery, beneath a pier crane.",
    );
    expect(bannedAt(spotsFixture, "m7").filter(([k]) => k === "spot")).toEqual(
      [],
    );
  });

  it("on the fixture with spots, full data equals data with every hidden thing removed", () => {
    for (const [checked, found] of [
      [mixedChecked(spotsFixture), mixedFound(spotsFixture)],
      [
        new Set(
          spotsFixture.collectibles
            .flatMap((s) => s.spots ?? [])
            .map((p) => p.id),
        ),
        none,
      ],
      [none, none],
    ]) {
      expect(leaks(spotsFixture, checked, found, "safe")).toEqual([]);
    }
  });

  it("the comparison sees a difference: a reference missing a visible spot gives another view", () => {
    // Canary: if the swap were dead, every equality above would be vacuous.
    const trimmed = withoutHidden(spotsFixture, "m3");
    const missing = {
      ...trimmed,
      collectibles: trimmed.collectibles.map((s) => ({
        ...s,
        spots: s.spots?.filter((p) => p.id !== "sp1-01"),
      })),
    };
    expect(
      isDeepStrictEqual(
        searchView(trimmed, "m3", none, "cannery"),
        searchView(missing, "m3", none, "cannery"),
      ),
    ).toBe(false);
  });
});

describe("searchView sections (ADR 0023 amendment)", () => {
  // addSections on the search fixture: Harbour Quay Zone is sec1-01 and
  // sec1-03 (m2), Foghorn Reach sec1-02 (m3) and sec1-04 (m4), Zephyr Hollow
  // Annex sec1-05 (m5).
  const sectioned = parseCurated(addSections(searchRaw()));

  it("probes the label of every section with no visible spot, and no visible section's", () => {
    const queries = leakQueries(sectioned, "m3");
    expect(queries).toContain("Zephyr Hollow Annex");
    expect(queries).not.toContain("Harbour Quay Zone");
    // Foghorn Reach shows at m3 through sec1-02, though sec1-04 is hidden.
    expect(queries).not.toContain("Foghorn Reach");
    expect(leakQueries(sectioned, "m1")).toEqual(
      expect.arrayContaining([
        "Harbour Quay Zone",
        "Foghorn Reach",
        "Zephyr Hollow Annex",
      ]),
    );
  });

  it("full data equals data with every hidden thing removed, sections included", () => {
    for (const [checked, found] of [
      [mixedChecked(sectioned), mixedFound(sectioned)],
      [none, none],
    ]) {
      expect(leaks(sectioned, checked, found, "safe")).toEqual([]);
    }
  });

  it("matches a visible spot by its section and a hidden one not at all", () => {
    expect(
      searchView(sectioned, "m3", none, "foghorn reach").spots.map((g) =>
        g.rows.map((r) => r.id),
      ),
    ).toEqual([["sec1-02"]]);
    expect(searchView(sectioned, "m3", none, "zephyr hollow").count).toBe(0);
  });
});
