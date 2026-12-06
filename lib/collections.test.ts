import { describe, expect, it } from "vitest";
import { collectionsView, parseCollectibleCountInput } from "./collections";
import { COLLECTIBLE_GROUPS, type CuratedData, isSetComplete } from "./curated";
import { loadCurated } from "./curated-load";
import { isSetCountable, isSetVisible, isTickable } from "./gates";
import { fixtureData } from "./test-fixtures/curated";

const fixture = fixtureData();
const real = loadCurated();

function form(fields: Record<string, string | Blob>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
}

describe("parseCollectibleCountInput", () => {
  it.each(["0", "7", "10", "99999"])("accepts found %s", (found) => {
    expect(parseCollectibleCountInput(form({ id: "s1", found }))).toEqual({
      id: "s1",
      found: Number(found),
    });
  });

  it.each([
    { name: "a blank count", fields: { found: "" } },
    { name: "a negative count", fields: { found: "-1" } },
    { name: "a fractional count", fields: { found: "1.5" } },
    { name: "an exponent count", fields: { found: "1e2" } },
    { name: "a padded count", fields: { found: "01" } },
    { name: "a signed count", fields: { found: "+1" } },
    { name: "a spaced count", fields: { found: " 1" } },
    { name: "a six-digit count", fields: { found: "100000" } },
    { name: "a file instead of a count", fields: { found: new Blob(["1"]) } },
    { name: "a blank id", fields: { id: "" } },
    { name: "a file instead of an id", fields: { id: new Blob(["s1"]) } },
  ])("rejects $name", ({ fields }) => {
    expect(
      parseCollectibleCountInput(form({ id: "s1", found: "3", ...fields })),
    ).toBeNull();
  });

  it.each(["id", "found"])("rejects a missing %s", (name) => {
    const fd = form({ id: "s1", found: "3" });
    fd.delete(name);
    expect(parseCollectibleCountInput(fd)).toBeNull();
  });
});

/** Mission order by slug, read from the data and not from the gates. */
function orders(data: CuratedData): Map<string, number> {
  return new Map(data.missions.map((m) => [m.slug, m.order]));
}

/** Whether a set shows at `at`, written against orders directly. */
function showsAt(data: CuratedData, setId: string, at: number): boolean {
  const order = orders(data);
  const set = data.collectibles.find((s) => s.id === setId)!;
  if (order.get(set.visible_after_mission)! > at) return false;
  if (set.area === undefined) return true;
  const area = data.areas.find((a) => a.slug === set.area);
  return area !== undefined && order.get(area.visible_after_mission)! <= at;
}

/** The mission a hidden set unlocks at: the later of its own and its area's. */
function unlockOrder(data: CuratedData, setId: string): number {
  const order = orders(data);
  const set = data.collectibles.find((s) => s.id === setId)!;
  const area = data.areas.find((a) => a.slug === set.area);
  return Math.max(
    order.get(set.visible_after_mission)!,
    area ? order.get(area.visible_after_mission)! : 0,
  );
}

/** Counts regimes, each with a stored count for every set id and an orphan. */
function regimes(data: CuratedData): [string, Map<string, number>][] {
  const build = (found: (i: number, total: number, target: number) => number) =>
    new Map<string, number>([
      ...data.collectibles.map((s, i): [string, number] => [
        s.id,
        found(i, s.total, s.completion_target ?? s.total),
      ]),
      ["orphan-set", 3],
    ]);
  return [
    ["empty", new Map([["orphan-set", 3]])],
    ["zero", build(() => 0)],
    ["one", build(() => 1)],
    ["at target", build((_i, _total, target) => target)],
    ["at total", build((_i, total) => total)],
    ["over total", build((_i, total) => total + 7)],
    ["mixed", build((i, total) => (i * 7) % (total + 3))],
  ];
}

describe("collectionsView", () => {
  it("lists the groups in the fixed order with visible rows and one locked row", () => {
    const counts = new Map([
      ["s1", 15],
      ["s2", 4],
      ["s4", 9],
    ]);
    const view = collectionsView(fixture, "m2", counts);
    expect(view.groups.map((g) => g.group)).toEqual([
      "collections",
      "exploration",
      "activities",
      "discovery",
    ]);
    const byGroup = Object.fromEntries(view.groups.map((g) => [g.group, g]));
    expect(byGroup.collections.rows.map((r) => r.id)).toEqual(["s1"]);
    expect(byGroup.collections.locked).toEqual({
      count: 1,
      unlockTitle: "Mission m7",
    });
    expect(byGroup.exploration.rows.map((r) => r.id)).toEqual(["s2"]);
    expect(byGroup.exploration.locked).toEqual({
      count: 1,
      unlockTitle: "Mission m6",
    });
    expect(byGroup.activities.rows.map((r) => r.id)).toEqual(["s3"]);
    expect(byGroup.activities.locked).toBeNull();
    expect(byGroup.discovery.rows).toEqual([]);
    expect(byGroup.discovery.locked).toEqual({
      count: 1,
      unlockTitle: "Mission m5",
    });
  });

  it("builds a row from the set, the stored count and the visible trophy", () => {
    const view = collectionsView(fixture, "m3", new Map([["s3", 30]]));
    const row = view.groups.flatMap((g) => g.rows).find((r) => r.id === "s3")!;
    expect(row).toEqual({
      id: "s3",
      name: "Set s3",
      found: 30,
      total: 50,
      at100: false,
      completionTarget: 40,
      trophy: { name: "Trophy tr2", target: 25 },
      ticks: { completion: 40, trophy: 25 },
      // A set with no spots: manual counter, no page.
      complete: false,
      oldCount: null,
      href: null,
    });
  });

  it("leaves the trophy and its tick out while the trophy is hidden", () => {
    // s3 shows at m2, its trophy tr2 at m3
    const view = collectionsView(fixture, "m2", new Map([["s3", 30]]));
    const row = view.groups.flatMap((g) => g.rows).find((r) => r.id === "s3")!;
    expect(row.trophy).toBeNull();
    expect(row.ticks).toEqual({ completion: 40, trophy: null });
  });

  it("puts a tick only where it sits short of the total", () => {
    // s5: total 8, target 6, trophy tr4 at 8 (the total)
    const view = collectionsView(fixture, "m8", new Map());
    const row = view.groups.flatMap((g) => g.rows).find((r) => r.id === "s5")!;
    expect(row.trophy).toEqual({ name: "Trophy tr4", target: 8 });
    expect(row.ticks).toEqual({ completion: 6, trophy: null });
    const plain = view.groups
      .flatMap((g) => g.rows)
      .find((r) => r.id === "s2")!;
    expect(plain).toMatchObject({
      completionTarget: null,
      trophy: null,
      ticks: { completion: null, trophy: null },
    });
  });

  it("clamps a stored count to the total and reads a missing one as 0", () => {
    const view = collectionsView(fixture, "m8", new Map([["s2", 99]]));
    const rows = view.groups.flatMap((g) => g.rows);
    expect(rows.find((r) => r.id === "s2")).toMatchObject({
      found: 10,
      at100: true,
    });
    expect(rows.find((r) => r.id === "s1")).toMatchObject({
      found: 0,
      at100: false,
    });
  });

  it("counts sets at 100% over the visible sets, in the header and per group", () => {
    // m1 shows s1 (target 15) and s2 (total 10)
    const view = collectionsView(
      fixture,
      "m1",
      new Map([
        ["s1", 15],
        ["s2", 9],
        ["s3", 50],
      ]),
    );
    expect(view.header).toEqual({ at100: 1, visible: 2 });
    const byGroup = Object.fromEntries(view.groups.map((g) => [g.group, g]));
    expect([byGroup.collections.at100, byGroup.collections.visible]).toEqual([
      1, 1,
    ]);
    expect([byGroup.exploration.at100, byGroup.exploration.visible]).toEqual([
      0, 1,
    ]);
  });

  it("leaves a group out when it has no visible and no hidden set", () => {
    const data = structuredClone(fixture);
    data.collectibles = data.collectibles.filter(
      (s) => s.group !== "activities",
    );
    const view = collectionsView(data, "m8", new Map());
    expect(view.groups.map((g) => g.group)).not.toContain("activities");
  });

  it("keeps a group that only has hidden sets, as its locked row", () => {
    const view = collectionsView(fixture, "m1", new Map());
    const discovery = view.groups.find((g) => g.group === "discovery")!;
    expect(discovery.rows).toEqual([]);
    expect(discovery.visible).toBe(0);
    expect(discovery.locked).toEqual({ count: 1, unlockTitle: "Mission m5" });
  });

  it("throws on an unknown current mission", () => {
    expect(() => collectionsView(fixture, "nope", new Map())).toThrow(/nope/);
  });
});

/** The data sets the property tests run on, with the ids their sweeps read. */
const datasets: [string, CuratedData][] = [
  ["fixture", fixture],
  ["real data", real],
];

describe("collectionsView properties", { timeout: 120_000 }, () => {
  it("has sets hidden past the first mission and shown later in both data sets", () => {
    // all-visible or all-hidden data would prove nothing on its own
    for (const [, data] of datasets) {
      const first = data.missions[0].order;
      const last = data.missions[data.missions.length - 1].order;
      expect(data.collectibles.some((s) => !showsAt(data, s.id, first))).toBe(
        true,
      );
      expect(data.collectibles.some((s) => showsAt(data, s.id, last))).toBe(
        true,
      );
    }
  });

  it.each(datasets)(
    "shows exactly the visible sets as rows, and rows plus locked make the group, every mission (%s)",
    (_name, data) => {
      for (const mission of data.missions) {
        for (const [regime, counts] of regimes(data)) {
          const where = `${mission.slug} ${regime}`;
          const view = collectionsView(data, mission.slug, counts);
          const expectedGroups = COLLECTIBLE_GROUPS.filter((g) =>
            data.collectibles.some((s) => s.group === g),
          );
          expect(
            view.groups.map((g) => g.group),
            where,
          ).toEqual(expectedGroups);
          for (const group of view.groups) {
            const inGroup = data.collectibles.filter(
              (s) => s.group === group.group,
            );
            const shown = inGroup.filter((s) =>
              showsAt(data, s.id, mission.order),
            );
            expect(
              group.rows.map((r) => r.id),
              `${where} ${group.group}`,
            ).toEqual(shown.map((s) => s.id));
            expect(
              group.rows.length + (group.locked?.count ?? 0),
              `${where} ${group.group}`,
            ).toBe(inGroup.length);
            expect(group.visible, `${where} ${group.group}`).toBe(shown.length);
            const hidden = inGroup.filter(
              (s) => !showsAt(data, s.id, mission.order),
            );
            if (hidden.length === 0) {
              expect(group.locked, `${where} ${group.group}`).toBeNull();
            } else {
              const unlock = Math.min(
                ...hidden.map((s) => unlockOrder(data, s.id)),
              );
              expect(group.locked, `${where} ${group.group}`).toEqual({
                count: hidden.length,
                unlockTitle: data.missions.find((m) => m.order === unlock)!
                  .title,
              });
            }
          }
          expect(view.header.visible, where).toBe(
            data.collectibles.filter((s) => showsAt(data, s.id, mission.order))
              .length,
          );
        }
      }
    },
  );

  it.each(datasets)(
    "clamps found to 0..total and marks 100% iff found reaches the target, every mission (%s)",
    (_name, data) => {
      for (const mission of data.missions) {
        for (const [regime, counts] of regimes(data)) {
          const view = collectionsView(data, mission.slug, counts);
          let at100 = 0;
          for (const row of view.groups.flatMap((g) => g.rows)) {
            const where = `${mission.slug} ${regime} ${row.id}`;
            const set = data.collectibles.find((s) => s.id === row.id)!;
            // A complete set counts its ticked spots (ADR 0023); none are
            // ticked here, so its found is 0 whatever the stored count.
            const stored = isSetComplete(set) ? 0 : (counts.get(row.id) ?? 0);
            expect(row.found, where).toBeGreaterThanOrEqual(0);
            expect(row.found, where).toBeLessThanOrEqual(set.total);
            expect(row.found, where).toBe(Math.min(stored, set.total));
            expect(row.total, where).toBe(set.total);
            expect(row.at100, where).toBe(
              stored >= (set.completion_target ?? set.total),
            );
            if (row.at100) at100++;
          }
          expect(view.header.at100, `${mission.slug} ${regime}`).toBe(at100);
          expect(
            view.groups.reduce((n, g) => n + g.at100, 0),
            `${mission.slug} ${regime}`,
          ).toBe(at100);
        }
      }
    },
  );

  it.each(datasets)(
    "shows a row's trophy iff that trophy is visible, every mission (%s)",
    (_name, data) => {
      const order = orders(data);
      for (const mission of data.missions) {
        const view = collectionsView(data, mission.slug, new Map());
        for (const row of view.groups.flatMap((g) => g.rows)) {
          const where = `${mission.slug} ${row.id}`;
          const set = data.collectibles.find((s) => s.id === row.id)!;
          const trophy = data.trophies.find((t) => t.id === set.trophy);
          const visible =
            trophy !== undefined &&
            order.get(trophy.visible_after_mission)! <= mission.order;
          if (visible) {
            expect(row.trophy, where).toEqual({
              name: trophy.name,
              target: set.trophy_target,
            });
          } else {
            expect(row.trophy, where).toBeNull();
            expect(row.ticks.trophy, where).toBeNull();
          }
        }
      }
    },
  );

  it.each(datasets)(
    "never loses a visible or at-100% set as the mission advances (%s)",
    (_name, data) => {
      for (const [regime, counts] of regimes(data)) {
        let before = { at100: -1, visible: -1 };
        let lockedBefore = Infinity;
        for (const mission of data.missions) {
          const view = collectionsView(data, mission.slug, counts);
          const locked = view.groups.reduce(
            (n, g) => n + (g.locked?.count ?? 0),
            0,
          );
          expect(
            view.header.at100,
            `${regime} ${mission.slug}`,
          ).toBeGreaterThanOrEqual(before.at100);
          expect(
            view.header.visible,
            `${regime} ${mission.slug}`,
          ).toBeGreaterThanOrEqual(before.visible);
          expect(locked, `${regime} ${mission.slug}`).toBeLessThanOrEqual(
            lockedBefore,
          );
          before = view.header;
          lockedBefore = locked;
        }
      }
    },
  );

  it.each(datasets)(
    "names no hidden set, hidden trophy, hidden area or later mission, every mission (%s)",
    (_name, data) => {
      for (const mission of data.missions) {
        const hiddenSets = data.collectibles.filter(
          (s) => !showsAt(data, s.id, mission.order),
        );
        const order = orders(data);
        const later = data.missions.filter((m) => m.order > mission.order);
        const hiddenAreas = data.areas.filter(
          (a) => order.get(a.visible_after_mission)! > mission.order,
        );
        const hiddenTrophies = data.trophies.filter(
          (t) => order.get(t.visible_after_mission)! > mission.order,
        );
        for (const [regime, counts] of regimes(data)) {
          const where = `${mission.slug} ${regime}`;
          const view = collectionsView(data, mission.slug, counts);
          // The only mission a LockedRow may name is its unlock title.
          const json = JSON.stringify({
            ...view,
            groups: view.groups.map((g) => ({ ...g, locked: null })),
          });
          // Text the gates allow, not read back from the view: hidden text that
          // repeats an allowed name is no leak.
          const shownText = [
            ...data.collectibles
              .filter((s) => showsAt(data, s.id, mission.order))
              .map((s) => s.name),
            ...data.trophies
              .filter((t) => !hiddenTrophies.includes(t))
              .map((t) => t.name),
          ];
          const leaks = (text: string, label: string) => {
            if (text === "" || shownText.includes(text)) return;
            expect(json, `${where} leaks ${label} ${text}`).not.toContain(text);
          };
          for (const s of hiddenSets) {
            leaks(s.name, "set");
            expect(json, `${where} leaks id ${s.id}`).not.toContain(
              `"${s.id}"`,
            );
            expect(json, `${where} leaks id ${s.id}`).not.toContain(
              s.id.replace(/-/g, " "),
            );
          }
          for (const t of hiddenTrophies) {
            leaks(t.name, "trophy");
            expect(json, `${where} leaks id ${t.id}`).not.toContain(
              `"${t.id}"`,
            );
          }
          for (const a of hiddenAreas) {
            leaks(a.name, "area");
            expect(json, `${where} leaks id ${a.slug}`).not.toContain(
              `"${a.slug}"`,
            );
          }
          for (const m of later) {
            leaks(m.title, "mission");
            expect(json, `${where} leaks ${m.slug}`).not.toContain(
              `"${m.slug}"`,
            );
          }
        }
      }
    },
  );

  it.each(datasets)(
    "gives the same view when every hidden set is replaced and its count changed (%s)",
    (_name, data) => {
      for (const mission of data.missions) {
        for (const [regime, counts] of regimes(data)) {
          const hiddenIds = new Set(
            data.collectibles
              .filter((s) => !showsAt(data, s.id, mission.order))
              .map((s) => s.id),
          );
          const redacted: CuratedData = {
            ...data,
            collectibles: data.collectibles.map((s, i) =>
              hiddenIds.has(s.id)
                ? {
                    id: `redacted-${i}`,
                    name: `Redacted ${i}`,
                    group: s.group,
                    total: 999,
                    visible_after_mission: s.visible_after_mission,
                    area: s.area,
                    sources: s.sources,
                  }
                : s,
            ),
          };
          const changed = new Map(counts);
          for (const [i, s] of data.collectibles.entries()) {
            if (!hiddenIds.has(s.id)) continue;
            changed.set(s.id, 500 + i);
            changed.set(`redacted-${i}`, 500 + i);
          }
          expect(
            collectionsView(redacted, mission.slug, changed),
            `${mission.slug} ${regime}`,
          ).toEqual(collectionsView(data, mission.slug, counts));
        }
      }
    },
  );

  it.each(datasets)(
    "counts a set as writable iff it is visible, and never an item, trophy or unknown id (%s)",
    (_name, data) => {
      const others = [
        ...data.items.map((i) => i.id),
        ...data.optionalMissions.map((o) => o.slug),
        ...data.trophies.map((t) => t.id),
        ...data.training.challenges.map((c) => c.id),
        ...data.missions.map((m) => m.slug),
        "orphan-set",
        "",
      ];
      for (const mission of data.missions) {
        for (const s of data.collectibles) {
          const where = `${mission.slug} ${s.id}`;
          const expected = showsAt(data, s.id, mission.order);
          expect(isSetCountable(data, s.id, mission.slug), where).toBe(
            expected,
          );
          expect(isSetVisible(data, s, mission.slug), where).toBe(expected);
          expect(isTickable(data, s.id, mission.slug), where).toBe(false);
        }
        for (const id of others) {
          expect(
            isSetCountable(data, id, mission.slug),
            `${mission.slug} ${id}`,
          ).toBe(false);
        }
      }
    },
  );
});
