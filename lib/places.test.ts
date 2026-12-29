import { describe, expect, it } from "vitest";
import {
  DISCOVERY_KINDS,
  PLACES_KIND_ORDER,
  type CuratedData,
  type Poi,
  type PoiKind,
} from "./curated";
import { loadCurated } from "./curated-load";
import {
  areaPlacesView,
  parsePoiFoundInput,
  placesFoundLabel,
  placesView,
  type AreaPlacesView,
  type PlacesView,
} from "./places";
import { fixtureData } from "./test-fixtures/curated";
import { bannedAt } from "./test-fixtures/hidden";

const fixture = fixtureData();
const real = loadCurated();

function form(fields: Record<string, string | Blob>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
}

describe("parsePoiFoundInput", () => {
  it.each([
    { checked: "true", found: true },
    { checked: "false", found: false },
  ])("reads checked=$checked as the target state", ({ checked, found }) => {
    expect(parsePoiFoundInput(form({ id: "lm1", checked }))).toEqual({
      id: "lm1",
      found,
    });
  });

  it.each([
    { name: "a blank id", fields: { id: "" } },
    { name: "a file instead of an id", fields: { id: new Blob(["lm1"]) } },
    { name: "an id over 100 characters", fields: { id: "a".repeat(101) } },
    { name: "a capitalised state", fields: { checked: "True" } },
    { name: "a numeric state", fields: { checked: "1" } },
    { name: "a blank state", fields: { checked: "" } },
    { name: "a padded state", fields: { checked: " true" } },
    {
      name: "a file instead of a state",
      fields: { checked: new Blob(["true"]) },
    },
  ])("rejects $name", ({ fields }) => {
    expect(
      parsePoiFoundInput(form({ id: "lm1", checked: "true", ...fields })),
    ).toBeNull();
  });

  it.each(["id", "checked"])("rejects a missing %s", (name) => {
    const fd = form({ id: "lm1", checked: "true" });
    fd.delete(name);
    expect(parsePoiFoundInput(fd)).toBeNull();
  });

  it("takes an id of exactly 100 characters; the id check is the gate's", () => {
    const id = "a".repeat(100);
    expect(parsePoiFoundInput(form({ id, checked: "true" }))).toEqual({
      id,
      found: true,
    });
  });
});

describe("placesFoundLabel", () => {
  it("reads found of visible", () => {
    expect(placesFoundLabel({ found: 1, visible: 3 })).toBe("1 of 3 found");
  });

  it("is absent while no discovery POI is visible", () => {
    expect(placesFoundLabel({ found: 0, visible: 0 })).toBeUndefined();
  });
});

const none = new Set<string>();

describe("placesView", () => {
  it("lists the sections in the Places order, discovery kinds first", () => {
    const view = placesView(fixture, "m8", none);
    expect(view.sections.map((s) => s.kind)).toEqual([
      "landmark",
      "easter-egg",
      "viewpoint",
      "training",
      "shop",
      "safehouse",
      "service",
      "activity",
    ]);
    expect(view.sections.map((s) => s.title)).toEqual([
      "Landmarks",
      "Easter eggs",
      "Viewpoints",
      "Training",
      "Shops",
      "Safehouses",
      "Services",
      "Activities",
    ]);
  });

  it("shows each section's visible rows in file order and one locked row for the rest", () => {
    const view = placesView(fixture, "m1", none);
    const byKind = Object.fromEntries(view.sections.map((s) => [s.kind, s]));
    expect(byKind.landmark.rows.map((r) => r.id)).toEqual(["lm1"]);
    expect(byKind.landmark.locked).toBeNull();
    expect(byKind.training.rows.map((r) => r.id)).toEqual(["p1"]);
    expect(byKind.training.locked).toEqual({
      count: 1,
      unlockTitle: "Mission m5",
    });
    expect(byKind.shop.rows.map((r) => r.id)).toEqual(["sh1"]);
    expect(byKind.shop.locked).toEqual({ count: 1, unlockTitle: "Mission m5" });
    // only hidden POIs: the section is just its locked row
    expect(byKind["easter-egg"].rows).toEqual([]);
    expect(byKind["easter-egg"].locked).toEqual({
      count: 1,
      unlockTitle: "Mission m7",
    });
    expect(byKind.viewpoint.locked).toEqual({
      count: 1,
      unlockTitle: "Mission m6",
    });
    expect(byKind.safehouse.rows).toEqual([]);
    expect(byKind.safehouse.locked).toEqual({
      count: 1,
      unlockTitle: "Mission m3",
    });
  });

  it("builds a service row from the POI: area tag, detail and no found control", () => {
    const view = placesView(fixture, "m5", none);
    const rows = view.sections.flatMap((s) => s.rows);
    const shop = rows.find((r) => r.id === "sh1")!;
    expect(shop).toEqual({
      id: "sh1",
      name: "Place sh1",
      kind: "shop",
      area: { slug: "r1", name: "Region One" },
      detail: "Clothing",
      chips: [],
    });
    // training: stats then fee; a fee on any kind joins the detail line
    expect(rows.find((r) => r.id === "p2")!.detail).toBe(
      "Strength, Cardio · $200",
    );
    expect(rows.find((r) => r.id === "sh2")!.detail).toBe("Weapons · $50");
    // no subtype, stats or fee: no detail line
    expect(rows.find((r) => r.id === "sf1")).not.toHaveProperty("detail");
  });

  it("gives a discovery row a found state and a service row none", () => {
    const view = placesView(fixture, "m8", none);
    for (const section of view.sections) {
      const discovery = (DISCOVERY_KINDS as readonly string[]).includes(
        section.kind,
      );
      expect("found" in section, section.kind).toBe(discovery);
      for (const row of section.rows) {
        expect("found" in row, row.id).toBe(discovery);
        expect("spoilered" in row, row.id).toBe(discovery);
        expect("accessibleName" in row, row.id).toBe(discovery);
      }
    }
  });

  it("counts found over visible discovery POIs, in the header and per section", () => {
    // at m6 lm1 and vp1 show; ee1 (m7) is hidden and its mark is ignored
    const view = placesView(fixture, "m6", new Set(["lm1", "ee1", "p1"]));
    expect(view.header).toEqual({ found: 1, visible: 2 });
    const byKind = Object.fromEntries(view.sections.map((s) => [s.kind, s]));
    expect([byKind.landmark.found, byKind.landmark.visible]).toEqual([1, 1]);
    expect([byKind.viewpoint.found, byKind.viewpoint.visible]).toEqual([0, 1]);
    expect([byKind["easter-egg"].found, byKind["easter-egg"].visible]).toEqual([
      0, 0,
    ]);
    // a mark on a service POI counts nowhere
    expect(byKind.training).not.toHaveProperty("found");
    expect(byKind.training.visible).toBe(2);
  });

  it("marks an unfound easter egg as spoilered under the name 'Easter egg', and keeps its text in the row", () => {
    const row = (visits: Set<string>, mode?: "safe" | "open") =>
      placesView(fixture, "m7", visits, mode)
        .sections.flatMap((s) => s.rows)
        .find((r) => r.id === "ee1")!;
    expect(row(none)).toMatchObject({
      found: false,
      spoilered: true,
      accessibleName: "Easter egg",
      name: "Place ee1",
      description: "A hidden tune plays here.",
    });
    expect(row(new Set(["ee1"]))).toMatchObject({
      found: true,
      spoilered: false,
      accessibleName: "Place ee1",
    });
    expect(row(none, "open")).toMatchObject({
      spoilered: false,
      accessibleName: "Place ee1",
    });
  });

  it("never spoilers a landmark or a viewpoint", () => {
    const rows = placesView(fixture, "m8", none).sections.flatMap(
      (s) => s.rows,
    );
    for (const id of ["lm1", "vp1"]) {
      expect(rows.find((r) => r.id === id)).toMatchObject({
        spoilered: false,
        accessibleName: `Place ${id}`,
      });
    }
  });

  it("shows a countdown and Soon lost chips while a POI is open, and none once it is closed", () => {
    // ac1 shows from m2 and is lost at m4
    const chips = (current: string) =>
      placesView(fixture, current, none)
        .sections.flatMap((s) => s.rows)
        .find((r) => r.id === "ac1")!.chips;
    expect(chips("m2")).toEqual([
      { variant: "soon-lost", text: "Soon lost" },
      { variant: "countdown", text: "Closes in 2 missions" },
    ]);
    expect(chips("m3")).toEqual([
      { variant: "soon-lost", text: "Soon lost" },
      { variant: "countdown", text: "Do this before your next story mission" },
    ]);
    // closed: the row stays, the chips go
    expect(chips("m4")).toEqual([]);
    expect(chips("m8")).toEqual([]);
  });

  it("leaves a section out when it has no visible and no hidden POI", () => {
    const data = structuredClone(fixture);
    data.pois = data.pois.filter((p) => p.kind !== "activity");
    const view = placesView(data, "m8", none);
    expect(view.sections.map((s) => s.kind)).not.toContain("activity");
  });

  it("throws on an unknown current mission", () => {
    expect(() => placesView(fixture, "nope", none)).toThrow(/nope/);
  });
});

/** Mission order by slug, read from the data and not from the gates. */
function orders(data: CuratedData): Map<string, number> {
  return new Map(data.missions.map((m) => [m.slug, m.order]));
}

/** Whether a POI shows at `at`, written against orders directly. */
function showsAt(data: CuratedData, poi: Poi, at: number): boolean {
  const order = orders(data);
  if (order.get(poi.visible_after_mission)! > at) return false;
  const area = data.areas.find((a) => a.slug === poi.area);
  return area !== undefined && order.get(area.visible_after_mission)! <= at;
}

/** The order a hidden POI unlocks at: the later of its own mission and its area's. */
function unlockOrder(data: CuratedData, poi: Poi): number {
  const order = orders(data);
  const area = data.areas.find((a) => a.slug === poi.area);
  return Math.max(
    order.get(poi.visible_after_mission)!,
    area ? order.get(area.visible_after_mission)! : 0,
  );
}

const isDiscovery = (poi: Poi) =>
  (DISCOVERY_KINDS as readonly string[]).includes(poi.kind);

/**
 * `data` with every POI hidden at `mission` replaced by a stand-in of the same
 * kind and area, and `visits` with each hidden POI's mark (and its stand-in's)
 * flipped. A view that reads nothing hidden is unchanged by either.
 */
function redactHidden(
  data: CuratedData,
  mission: { slug: string; order: number },
  visits: Set<string>,
): { redacted: CuratedData; flipped: Set<string> } {
  const hiddenIds = new Set(
    data.pois.filter((p) => !showsAt(data, p, mission.order)).map((p) => p.id),
  );
  const redacted: CuratedData = {
    ...data,
    pois: data.pois.map((p, i) =>
      hiddenIds.has(p.id)
        ? {
            id: `redacted-${i}`,
            name: `Redacted ${i}`,
            kind: p.kind,
            area: p.area,
            visible_after_mission: p.visible_after_mission,
            sources: p.sources,
          }
        : p,
    ),
  };
  // a hidden POI's mark, and its stand-in's, is the opposite of the original's
  const flipped = new Set(visits);
  for (const [i, p] of data.pois.entries()) {
    if (!hiddenIds.has(p.id)) continue;
    const on = !visits.has(p.id);
    for (const id of [p.id, `redacted-${i}`]) {
      if (on) flipped.add(id);
      else flipped.delete(id);
    }
  }
  return { redacted, flipped };
}

/** Mark regimes, each with an orphan id and, but for the first, marks on service POIs too. */
function regimes(data: CuratedData): [string, Set<string>][] {
  const ids = data.pois.map((p) => p.id);
  return [
    ["no marks", new Set(["orphan-poi"])],
    ["every POI", new Set([...ids, "orphan-poi"])],
    [
      "every other POI",
      new Set([...ids.filter((_, i) => i % 2 === 0), "orphan-poi"]),
    ],
  ];
}

const datasets: [string, CuratedData][] = [
  ["fixture", fixture],
  ["real data", real],
];

/**
 * A check of what serialised view text names that the gates hide at `mission`:
 * hidden POIs' names, descriptions and ids, hidden areas and later missions.
 * It returns an empty list when clean. `allowed` is extra fixed text the view
 * may carry. The hidden text is gathered once here, so build one check per
 * mission and reuse it for every view: gathering it per view grows with the
 * whole data set and timed out in CI.
 */
function leakCheck(
  data: CuratedData,
  mission: string,
  allowed: string[] = [],
): (json: string) => string[] {
  const at = orders(data).get(mission)!;
  const order = orders(data);
  const hidden = data.pois.filter((p) => !showsAt(data, p, at));
  const visible = data.pois.filter((p) => showsAt(data, p, at));
  // Text the gates allow, from the data and not read back from the view:
  // hidden text that repeats an allowed name is no leak.
  const shownText = [
    ...visible.flatMap((p) => [
      p.name,
      p.description ?? "",
      p.fee ?? "",
      ...(p.stats ?? []),
    ]),
    ...data.areas
      .filter((a) => order.get(a.visible_after_mission)! <= at)
      .map((a) => a.name),
    "Easter egg",
    "Clothing",
    "Weapons",
    "Vehicle mods",
    "Other",
    ...allowed,
  ].filter((t) => t !== "");
  const hiddenIds = new Set(hidden.map((p) => p.id));
  // [text to look for, how a leak of it is reported]
  const banned: [text: string, label: string][] = [
    ...bannedAt(data, mission)
      // slugs are checked quoted below: one can sit inside another
      .filter(([, text]) => !hiddenIds.has(text))
      .filter(([, text]) => !shownText.some((s) => s.includes(text)))
      .map(([kind, text]): [string, string] => [text, `${kind} ${text}`]),
    ...hidden.map((p): [string, string] => [`"${p.id}"`, `id ${p.id}`]),
    ...data.areas
      .filter((a) => order.get(a.visible_after_mission)! > at)
      .map((a): [string, string] => [`"${a.slug}"`, `area ${a.slug}`]),
    ...data.missions
      .filter((m) => m.order > at)
      .map((m): [string, string] => [`"${m.slug}"`, `mission ${m.slug}`]),
  ];
  return (json) =>
    banned.filter(([text]) => json.includes(text)).map(([, label]) => label);
}

// The Places sections' fixed titles: a hidden collectible section of the same
// name (WAiNK's Landmarks) is no leak.
const SECTION_TITLES = [
  "Landmarks",
  "Easter eggs",
  "Viewpoints",
  "Training",
  "Shops",
  "Safehouses",
  "Services",
  "Activities",
];

function leaksIn(
  data: CuratedData,
  mission: string,
  view: PlacesView,
): string[] {
  // The only mission a LockedRow may name is its unlock title.
  return leakCheck(
    data,
    mission,
    SECTION_TITLES,
  )(
    JSON.stringify({
      ...view,
      sections: view.sections.map((s) => ({ ...s, locked: null })),
    }),
  );
}

describe("placesView properties", { timeout: 120_000 }, () => {
  it("has POIs hidden at the first mission and shown at the last in both data sets", () => {
    // all-visible or all-hidden data would prove nothing on its own
    for (const [, data] of datasets) {
      const first = data.missions[0].order;
      const last = data.missions[data.missions.length - 1].order;
      expect(data.pois.some((p) => !showsAt(data, p, first))).toBe(true);
      expect(data.pois.some((p) => showsAt(data, p, last))).toBe(true);
    }
  });

  it.each(datasets)(
    "shows exactly the visible POIs as rows, and rows plus locked make the section, every mission (%s)",
    (_name, data) => {
      for (const mission of data.missions) {
        for (const [regime, visits] of regimes(data)) {
          const where = `${mission.slug} ${regime}`;
          const view = placesView(data, mission.slug, visits);
          expect(
            view.sections.map((s) => s.kind),
            where,
          ).toEqual(
            PLACES_KIND_ORDER.filter((k) =>
              data.pois.some((p) => p.kind === k),
            ),
          );
          for (const section of view.sections) {
            const inKind = data.pois.filter((p) => p.kind === section.kind);
            const shown = inKind.filter((p) => showsAt(data, p, mission.order));
            const label = `${where} ${section.kind}`;
            expect(
              section.rows.map((r) => r.id),
              label,
            ).toEqual(shown.map((p) => p.id));
            expect(section.visible, label).toBe(shown.length);
            expect(
              section.rows.length + (section.locked?.count ?? 0),
              label,
            ).toBe(inKind.length);
            const hidden = inKind.filter(
              (p) => !showsAt(data, p, mission.order),
            );
            if (hidden.length === 0) {
              expect(section.locked, label).toBeNull();
            } else {
              const unlock = Math.min(
                ...hidden.map((p) => unlockOrder(data, p)),
              );
              expect(section.locked, label).toEqual({
                count: hidden.length,
                unlockTitle: data.missions.find((m) => m.order === unlock)!
                  .title,
              });
            }
            for (const row of section.rows) {
              const poi = data.pois.find((p) => p.id === row.id)!;
              expect(row.name, label).toBe(poi.name);
              expect(row.kind, label).toBe(poi.kind);
              expect(row.area?.slug, label).toBe(poi.area);
            }
          }
          const discovery = data.pois.filter(
            (p) => isDiscovery(p) && showsAt(data, p, mission.order),
          );
          expect(view.header.visible, where).toBe(discovery.length);
        }
      }
    },
  );

  it.each(datasets)(
    "counts found over visible discovery POIs only, and only they carry a found state, every mission (%s)",
    (_name, data) => {
      for (const mission of data.missions) {
        for (const [regime, visits] of regimes(data)) {
          const where = `${mission.slug} ${regime}`;
          const view = placesView(data, mission.slug, visits);
          let found = 0;
          for (const section of view.sections) {
            let inSection = 0;
            for (const row of section.rows) {
              const poi = data.pois.find((p) => p.id === row.id)!;
              expect("found" in row, `${where} ${row.id}`).toBe(
                isDiscovery(poi),
              );
              if (!isDiscovery(poi)) continue;
              expect(row.found, `${where} ${row.id}`).toBe(visits.has(row.id));
              if (row.found) inSection++;
            }
            expect("found" in section, `${where} ${section.kind}`).toBe(
              (DISCOVERY_KINDS as readonly string[]).includes(section.kind),
            );
            if (section.found !== undefined) {
              expect(section.found, `${where} ${section.kind}`).toBe(inSection);
              expect(section.found).toBeLessThanOrEqual(section.visible);
              found += inSection;
            }
          }
          expect(view.header.found, where).toBe(found);
          expect(view.header.found, where).toBeLessThanOrEqual(
            view.header.visible,
          );
          expect(placesFoundLabel(view.header) === undefined, where).toBe(
            view.header.visible === 0,
          );
        }
      }
    },
  );

  it.each(datasets)(
    "spoilers an easter egg iff it is unfound and spoiler mode is safe, every mission (%s)",
    (_name, data) => {
      for (const mission of data.missions) {
        for (const [regime, visits] of regimes(data)) {
          for (const mode of ["safe", "open"] as const) {
            const where = `${mission.slug} ${regime} ${mode}`;
            const view = placesView(data, mission.slug, visits, mode);
            for (const row of view.sections.flatMap((s) => s.rows)) {
              if (!("found" in row)) continue;
              const spoilered =
                row.kind === "easter-egg" &&
                !visits.has(row.id) &&
                mode === "safe";
              expect(row.spoilered, `${where} ${row.id}`).toBe(spoilered);
              expect(row.accessibleName, `${where} ${row.id}`).toBe(
                spoilered ? "Easter egg" : row.name,
              );
            }
          }
        }
      }
    },
  );

  it.each(datasets)(
    "shows chips only while a POI is open and keeps closed rows, every mission (%s)",
    (_name, data) => {
      const order = orders(data);
      for (const mission of data.missions) {
        const view = placesView(data, mission.slug, new Set());
        for (const row of view.sections.flatMap((s) => s.rows)) {
          const poi = data.pois.find((p) => p.id === row.id)!;
          const left =
            poi.lost_at_mission === undefined
              ? Infinity
              : order.get(poi.lost_at_mission)! - mission.order;
          const where = `${mission.slug} ${row.id}`;
          if (left < 1 || left === Infinity) {
            expect(row.chips, where).toEqual([]);
            continue;
          }
          expect(
            row.chips.map((c) => c.variant),
            where,
          ).toEqual(left <= 3 ? ["soon-lost", "countdown"] : ["countdown"]);
          expect(row.chips.at(-1)!.text, where).toBe(
            left === 1
              ? "Do this before your next story mission"
              : `Closes in ${left} missions`,
          );
        }
      }
    },
  );

  it.each(datasets)(
    "never loses a visible, found or locked-then-shown POI as the mission advances (%s)",
    (_name, data) => {
      for (const [regime, visits] of regimes(data)) {
        let before = { found: -1, visible: -1 };
        let lockedBefore = Infinity;
        const visibleBefore = new Map<string, number>();
        for (const mission of data.missions) {
          const view = placesView(data, mission.slug, visits);
          const where = `${regime} ${mission.slug}`;
          const locked = view.sections.reduce(
            (n, s) => n + (s.locked?.count ?? 0),
            0,
          );
          expect(view.header.found, where).toBeGreaterThanOrEqual(before.found);
          expect(view.header.visible, where).toBeGreaterThanOrEqual(
            before.visible,
          );
          expect(locked, where).toBeLessThanOrEqual(lockedBefore);
          for (const s of view.sections) {
            expect(s.visible, `${where} ${s.kind}`).toBeGreaterThanOrEqual(
              visibleBefore.get(s.kind) ?? 0,
            );
            visibleBefore.set(s.kind, s.visible);
          }
          before = view.header;
          lockedBefore = locked;
        }
      }
    },
  );

  it.each(datasets)(
    "names no hidden POI, hidden area or later mission, with a mark on every POI, every mission (%s)",
    (_name, data) => {
      const every = regimes(data)[1][1];
      for (const mission of data.missions) {
        const view = placesView(data, mission.slug, every);
        expect(leaksIn(data, mission.slug, view), mission.slug).toEqual([]);
      }
    },
  );

  // Canary: the leak check must fail on a view with hidden text in it, or the
  // test above is vacuous.
  it.each(datasets)(
    "the leak check catches a hidden POI's name, id, area or later mission put into a view (%s)",
    (_name, data) => {
      const first = data.missions[0];
      const hidden = data.pois.find((p) => !showsAt(data, p, first.order))!;
      const hiddenArea = data.areas.find(
        (a) => orders(data).get(a.visible_after_mission)! > first.order,
      );
      const later = data.missions.find((m) => m.order > first.order)!;
      const view = placesView(data, first.slug, new Set());
      expect(leaksIn(data, first.slug, view)).toEqual([]);
      for (const injected of [
        hidden.name,
        hidden.id,
        ...(hiddenArea ? [hiddenArea.name] : []),
        later.title,
      ]) {
        const leaky: PlacesView = {
          ...view,
          sections: [
            ...view.sections,
            {
              kind: injected as PoiKind,
              title: injected,
              rows: [],
              visible: 0,
              locked: null,
            },
          ],
        };
        expect(leaksIn(data, first.slug, leaky), injected).not.toEqual([]);
      }
    },
  );

  it.each(datasets)(
    "gives the same view when every hidden POI is replaced and its mark flipped (%s)",
    (_name, data) => {
      for (const mission of data.missions) {
        for (const [regime, visits] of regimes(data)) {
          const { redacted, flipped } = redactHidden(data, mission, visits);
          expect(
            placesView(redacted, mission.slug, flipped),
            `${mission.slug} ${regime}`,
          ).toEqual(placesView(data, mission.slug, visits));
        }
      }
    },
  );
});

/**
 * `fixture` with a county-parented district "t1" (Town T, m1) and a landmark
 * "cp1" on the county c1 and a shop "tp1" in the town, for the county scope.
 */
function withTown(): CuratedData {
  const data = structuredClone(fixture);
  data.areas.push({
    ...data.areas.find((a) => a.slug === "d1")!,
    slug: "t1",
    name: "Town T",
    parent: "c1",
    visible_after_mission: "m1",
  });
  const base = data.pois.find((p) => p.id === "sh1")!;
  data.pois.push(
    {
      ...data.pois.find((p) => p.id === "lm1")!,
      id: "cp1",
      name: "Place cp1",
      area: "c1",
    },
    { ...base, id: "tp1", name: "Place tp1", area: "t1" },
  );
  return data;
}

const ids = (view: AreaPlacesView | null) => view?.rows.map((r) => r.id);

describe("areaPlacesView", () => {
  it.each([
    {
      name: "a region holds its own and its districts' POIs",
      area: "r2",
      mission: "m7",
      rows: ["p2", "sh2", "sv1", "ee1", "vp1"],
    },
    {
      name: "a region without districts holds only its own",
      area: "r1",
      mission: "m7",
      rows: ["p1", "sh1", "sf1", "ac1", "lm1"],
    },
    {
      name: "a district holds only itself",
      area: "d1",
      mission: "m7",
      rows: ["vp1"],
    },
  ])("scopes to the sheet's placed set: $name", ({ area, mission, rows }) => {
    expect(ids(areaPlacesView(fixture, mission, area, none))).toEqual(rows);
  });

  it("scopes a county to itself and its county-parented districts, never its regions", () => {
    const view = areaPlacesView(withTown(), "m7", "c1", none);
    expect(ids(view)).toEqual(["tp1", "cp1"]);
  });

  it("leaves out POIs not yet visible, and the section while none is", () => {
    expect(ids(areaPlacesView(fixture, "m1", "r1", none))).toEqual([
      "p1",
      "sh1",
      "lm1",
    ]);
    // r2 is hidden at m1, and d1 at m5: nothing to show, nothing to say
    expect(areaPlacesView(fixture, "m1", "r2", none)).toBeNull();
    expect(areaPlacesView(fixture, "m5", "d1", none)).toBeNull();
    // d1 is reached at m6 with vp1 in it
    expect(ids(areaPlacesView(fixture, "m6", "d1", none))).toEqual(["vp1"]);
  });

  it("is null for an unknown area and for data with no POIs", () => {
    expect(areaPlacesView(fixture, "m7", "nope", none)).toBeNull();
    const bare = { ...fixture, pois: [] };
    expect(areaPlacesView(bare, "m7", "r1", none)).toBeNull();
  });

  it("orders service kinds first, then discovery kinds, each in file order", () => {
    const data = withTown();
    // a second landmark in r1, after the viewpoint-free kinds, to see file order
    data.pois.push({
      ...data.pois.find((p) => p.id === "lm1")!,
      id: "lm2",
      name: "Place lm2",
    });
    expect(
      areaPlacesView(data, "m7", "r1", none)?.rows.map((r) => r.kind),
    ).toEqual([
      "training",
      "shop",
      "safehouse",
      "activity",
      "landmark",
      "landmark",
    ]);
    expect(ids(areaPlacesView(data, "m7", "r1", none))).toEqual([
      "p1",
      "sh1",
      "sf1",
      "ac1",
      "lm1",
      "lm2",
    ]);
    expect(
      areaPlacesView(fixture, "m7", "r2", none)?.rows.map((r) => r.kind),
    ).toEqual(["training", "shop", "service", "easter-egg", "viewpoint"]);
  });

  it.each([
    { id: "p2", detail: "Training · Strength, Cardio · $200" },
    { id: "p1", detail: "Training · Strength · $100" },
    { id: "sh1", detail: "Shop · Clothing" },
    { id: "sh2", detail: "Shop · Weapons · $50" },
    { id: "sf1", detail: "Safehouse" },
    { id: "sv1", detail: "Service" },
    { id: "ac1", detail: "Activity" },
    // a discovery row's detail is its kind alone: no description on the sheet
    { id: "lm1", detail: "Landmark" },
    { id: "vp1", detail: "Viewpoint" },
  ])("reads $id's detail as '$detail'", ({ id, detail }) => {
    const rows = ["r1", "r2"].flatMap(
      (a) => areaPlacesView(fixture, "m7", a, none)?.rows ?? [],
    );
    const row = rows.find((r) => r.id === id)!;
    expect(row.detail).toBe(detail);
    if (row.kind === "landmark" || row.kind === "viewpoint") {
      expect(row).not.toHaveProperty("description");
    }
  });

  it("hides the area tag of the sheet's own area and keeps a district's", () => {
    const rows = areaPlacesView(fixture, "m7", "r2", none)!.rows;
    expect(rows.filter((r) => r.id !== "vp1").map((r) => r.area)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    expect(rows.find((r) => r.id === "vp1")!.area).toEqual({
      slug: "d1",
      name: "District One",
    });
    // on the district's own sheet its tag goes too
    expect(areaPlacesView(fixture, "m7", "d1", none)!.rows[0].area).toBe(
      undefined,
    );
    // a town's POI keeps its tag on the county sheet, the county's own has none
    const county = areaPlacesView(withTown(), "m7", "c1", none)!.rows;
    expect(county.map((r) => r.area?.name)).toEqual(["Town T", undefined]);
  });

  it("counts found discovery POIs over all visible POIs, ignoring marks on hidden, service and orphan ids", () => {
    // r2 at m6: p2 sh2 sv1 vp1 are visible, ee1 (m7) is not
    const marks = new Set(["ee1", "sh2", "sv1", "lm1", "orphan"]);
    expect(areaPlacesView(fixture, "m6", "r2", marks)).toMatchObject({
      found: 0,
      total: 4,
    });
    expect(
      areaPlacesView(fixture, "m6", "r2", new Set([...marks, "vp1"])),
    ).toMatchObject({ found: 1, total: 4 });
    // at m7 the egg shows and counts
    expect(areaPlacesView(fixture, "m7", "r2", marks)).toMatchObject({
      found: 1,
      total: 5,
    });
  });

  it("gives discovery rows a found state and service rows none", () => {
    const rows = areaPlacesView(fixture, "m7", "r2", new Set(["vp1"]))!.rows;
    for (const row of rows) {
      const discovery = (DISCOVERY_KINDS as readonly string[]).includes(
        row.kind,
      );
      expect("found" in row, row.id).toBe(discovery);
    }
    expect(rows.find((r) => r.id === "vp1")).toMatchObject({
      found: true,
      accessibleName: "Place vp1",
    });
  });

  it.each([
    {
      name: "an unfound egg in safe mode",
      visits: none,
      mode: "safe" as const,
      expected: {
        found: false,
        spoilered: true,
        accessibleName: "Easter egg",
        // the spoiler bar's contents
        name: "Place ee1",
        description: "A hidden tune plays here.",
        detail: "Easter egg",
      },
    },
    {
      name: "a found egg",
      visits: new Set(["ee1"]),
      mode: "safe" as const,
      expected: {
        found: true,
        spoilered: false,
        accessibleName: "Place ee1",
        name: "Place ee1",
        detail: "Easter egg",
      },
    },
    {
      name: "an unfound egg in open mode",
      visits: none,
      mode: "open" as const,
      expected: {
        found: false,
        spoilered: false,
        accessibleName: "Place ee1",
        name: "Place ee1",
        detail: "Easter egg",
      },
    },
  ])("handles $name", ({ visits, mode, expected }) => {
    const row = areaPlacesView(fixture, "m7", "r2", visits, mode)!.rows.find(
      (r) => r.id === "ee1",
    )!;
    expect(row).toMatchObject(expected);
    // only the spoiler bar carries the description on the sheet
    expect("description" in row).toBe(expected.spoilered);
  });

  it("keeps a closed POI's row and drops its chips", () => {
    // ac1 shows from m2 and is lost at m4
    const chips = (mission: string) =>
      areaPlacesView(fixture, mission, "r1", none)!.rows.find(
        (r) => r.id === "ac1",
      )!.chips;
    expect(chips("m2")).toEqual([
      { variant: "soon-lost", text: "Soon lost" },
      { variant: "countdown", text: "Closes in 2 missions" },
    ]);
    expect(chips("m4")).toEqual([]);
    expect(chips("m7")).toEqual([]);
  });
});

const KIND_LABELS = [
  "Training",
  "Shop",
  "Safehouse",
  "Service",
  "Activity",
  "Landmark",
  "Easter egg",
  "Viewpoint",
];

describe("areaPlacesView properties", { timeout: 120_000 }, () => {
  /** The POIs a sheet may show at `at`, written against the area tree directly. */
  function expectedIds(data: CuratedData, area: string, at: number): string[] {
    const own = data.areas.find((a) => a.slug === area)!;
    const scope = new Set([
      area,
      ...(own.kind === "district"
        ? []
        : data.areas
            .filter((a) => a.kind === "district" && a.parent === area)
            .map((a) => a.slug)),
    ]);
    const visible = data.pois.filter(
      (p) => scope.has(p.area) && showsAt(data, p, at),
    );
    // service kinds before discovery kinds, then PLACES_KIND_ORDER; sort is stable
    const rank = (p: Poi) =>
      (isDiscovery(p) ? 100 : 0) + PLACES_KIND_ORDER.indexOf(p.kind);
    return visible.sort((a, b) => rank(a) - rank(b)).map((p) => p.id);
  }

  it.each(datasets)(
    "shows exactly the visible POIs of the sheet's scope, with its counts, for every area at every mission (%s)",
    (_name, data) => {
      for (const mission of data.missions) {
        for (const [regime, visits] of regimes(data)) {
          for (const area of data.areas) {
            const where = `${mission.slug} ${regime} ${area.slug}`;
            const view = areaPlacesView(data, mission.slug, area.slug, visits);
            const want = expectedIds(data, area.slug, mission.order);
            expect(ids(view) ?? [], where).toEqual(want);
            expect(view === null, where).toBe(want.length === 0);
            if (view === null) continue;
            expect(view.total, where).toBe(want.length);
            expect(view.found, where).toBe(
              want.filter(
                (id) =>
                  isDiscovery(data.pois.find((p) => p.id === id)!) &&
                  visits.has(id),
              ).length,
            );
            for (const row of view.rows) {
              const poi = data.pois.find((p) => p.id === row.id)!;
              expect(row.found === true, `${where} ${row.id}`).toBe(
                isDiscovery(poi) && visits.has(poi.id),
              );
              expect(row.area?.slug === area.slug, where).toBe(false);
            }
          }
        }
      }
    },
  );

  it.each(datasets)(
    "names no hidden POI, hidden area or later mission, with a mark on every POI, every area at every mission (%s)",
    (_name, data) => {
      const every = regimes(data)[1][1];
      for (const mission of data.missions) {
        const leaks = leakCheck(data, mission.slug, KIND_LABELS);
        for (const area of data.areas) {
          const view = areaPlacesView(data, mission.slug, area.slug, every);
          expect(
            leaks(JSON.stringify(view)),
            `${mission.slug} ${area.slug}`,
          ).toEqual([]);
        }
      }
    },
  );

  // Canary: the leak check must fail on a view with hidden text in it, or the
  // test above is vacuous.
  it.each(datasets)(
    "the leak check catches a hidden POI's name, id or later mission put into a sheet view (%s)",
    (_name, data) => {
      const first = data.missions[0];
      const hidden = data.pois.find((p) => !showsAt(data, p, first.order))!;
      const later = data.missions.find((m) => m.order > first.order)!;
      const view = {
        found: 0,
        total: 0,
        rows: [] as AreaPlacesView["rows"],
      };
      const leaks = leakCheck(data, first.slug, KIND_LABELS);
      const check = (v: unknown) => leaks(JSON.stringify(v));
      expect(check(view)).toEqual([]);
      for (const injected of [hidden.name, hidden.id, later.title]) {
        expect(
          check({ ...view, rows: [{ name: injected }] }),
          injected,
        ).not.toEqual([]);
      }
    },
  );

  it.each(datasets)(
    "gives the same view when every hidden POI is replaced and its mark flipped, every area at every mission (%s)",
    (_name, data) => {
      for (const mission of data.missions) {
        const [, visits] = regimes(data)[2];
        const { redacted, flipped } = redactHidden(data, mission, visits);
        for (const area of data.areas) {
          expect(
            areaPlacesView(redacted, mission.slug, area.slug, flipped),
            `${mission.slug} ${area.slug}`,
          ).toEqual(areaPlacesView(data, mission.slug, area.slug, visits));
        }
      }
    },
  );
});
