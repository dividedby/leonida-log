import { describe, expect, it } from "vitest";
import {
  DISCOVERY_KINDS,
  PLACES_KIND_ORDER,
  type CuratedData,
  type Poi,
} from "./curated";
import { loadCurated } from "./curated-load";
import { isPoiMarkable, isPoiVisible, isTickable } from "./gates";
import { parsePoiFoundInput, placesFoundLabel, placesView } from "./places";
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
      const order = orders(data);
      for (const mission of data.missions) {
        const hidden = data.pois.filter(
          (p) => !showsAt(data, p, mission.order),
        );
        const visible = data.pois.filter((p) =>
          showsAt(data, p, mission.order),
        );
        const view = placesView(data, mission.slug, every);
        // The only mission a LockedRow may name is its unlock title.
        const json = JSON.stringify({
          ...view,
          sections: view.sections.map((s) => ({ ...s, locked: null })),
        });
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
            .filter((a) => order.get(a.visible_after_mission)! <= mission.order)
            .map((a) => a.name),
          "Easter egg",
          "Clothing",
          "Weapons",
          "Vehicle mods",
          "Other",
        ].filter((t) => t !== "");
        const hiddenIds = new Set(hidden.map((p) => p.id));
        for (const [kind, text] of bannedAt(data, mission.slug)) {
          // slugs are checked quoted below: one can sit inside another
          if (hiddenIds.has(text)) continue;
          if (shownText.some((s) => s.includes(text))) continue;
          expect(json, `${mission.slug} leaks ${kind} ${text}`).not.toContain(
            text,
          );
        }
        for (const p of hidden) {
          expect(json, `${mission.slug} leaks id ${p.id}`).not.toContain(
            `"${p.id}"`,
          );
        }
        for (const a of data.areas.filter(
          (a) => order.get(a.visible_after_mission)! > mission.order,
        )) {
          expect(json, `${mission.slug} leaks area ${a.slug}`).not.toContain(
            `"${a.slug}"`,
          );
        }
        for (const m of data.missions.filter((m) => m.order > mission.order)) {
          expect(json, `${mission.slug} leaks ${m.slug}`).not.toContain(
            `"${m.slug}"`,
          );
        }
      }
    },
  );

  it.each(datasets)(
    "gives the same view when every hidden POI is replaced and its mark flipped (%s)",
    (_name, data) => {
      for (const mission of data.missions) {
        for (const [regime, visits] of regimes(data)) {
          const hiddenIds = new Set(
            data.pois
              .filter((p) => !showsAt(data, p, mission.order))
              .map((p) => p.id),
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
          expect(
            placesView(redacted, mission.slug, flipped),
            `${mission.slug} ${regime}`,
          ).toEqual(placesView(data, mission.slug, visits));
        }
      }
    },
  );

  it.each(datasets)(
    "lets a mark be written iff the POI is a visible discovery POI, and never an item, trophy or unknown id (%s)",
    (_name, data) => {
      const others = [
        ...data.items.map((i) => i.id),
        ...data.optionalMissions.map((o) => o.slug),
        ...data.trophies.map((t) => t.id),
        ...data.training.challenges.map((c) => c.id),
        ...data.collectibles.map((s) => s.id),
        ...data.missions.map((m) => m.slug),
        "orphan-poi",
        "",
      ];
      for (const mission of data.missions) {
        for (const p of data.pois) {
          const where = `${mission.slug} ${p.id}`;
          const shows = showsAt(data, p, mission.order);
          expect(isPoiVisible(data, p, mission.slug), where).toBe(shows);
          expect(isPoiMarkable(data, p.id, mission.slug), where).toBe(
            shows && isDiscovery(p),
          );
          expect(isTickable(data, p.id, mission.slug), where).toBe(false);
        }
        for (const id of others) {
          expect(
            isPoiMarkable(data, id, mission.slug),
            `${mission.slug} ${id}`,
          ).toBe(false);
        }
      }
    },
  );
});
