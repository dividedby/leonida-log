import { describe, expect, it } from "vitest";
import { parseCurated } from "./curated";
import { loadCurated } from "./curated-load";
import { romanceView } from "./romance";
import { fixtureData, fixtureRaw } from "./test-fixtures/curated";

// Fixture (lib/test-fixtures/curated.ts): levels all at m1, level 2 unnamed;
// raise 1 (m1), raise 2 (m5); lower 1 (m1). Stakes: m5, before the m7 gate,
// lost at m7. Flagged rows: item a (visible m1, never closes) and optional o3
// (opens at m2, closes at m7). Gates: m3 and m7.
const data = fixtureData();
const real = loadCurated();
const none: ReadonlySet<string> = new Set();

const rowIds = (view: ReturnType<typeof romanceView>) =>
  view?.rows?.rows.map((r) => r.id) ?? [];

describe("romanceView", () => {
  it("throws on an unknown or optional mission", () => {
    expect(() => romanceView(data, "nope", none)).toThrow("nope");
    expect(() => romanceView(data, "o1", none)).toThrow("o1");
  });

  it("is null while no level is visible, and exists from the levels' mission", () => {
    const raw = fixtureRaw();
    for (const l of raw.romance.levels) l.visible_after_mission = "m2";
    for (const e of [...raw.romance.raises, ...raw.romance.lowers]) {
      e.visible_after_mission = "m2";
    }
    const later = parseCurated(raw);
    expect(romanceView(later, "m1", none)).toBeNull();
    expect(romanceView(later, "m2", none)).not.toBeNull();
  });

  it("is null before Coming Home on the real data and exists from it", () => {
    const before = real.missions.slice(
      0,
      real.missions.findIndex((m) => m.slug === "coming-home"),
    );
    expect(before.length).toBeGreaterThan(0);
    for (const m of before) {
      expect(romanceView(real, m.slug, none), m.slug).toBeNull();
    }
    expect(romanceView(real, "coming-home", none)).not.toBeNull();
  });

  describe("levels", () => {
    it("lists the four levels in order, level 2 by number only", () => {
      expect(romanceView(data, "m1", none)?.levels).toEqual([
        { level: 1, label: "Meter one" },
        { level: 2, label: "Level 2" },
        { level: 3, label: "Meter three" },
        { level: 4, label: "Meter four" },
      ]);
    });

    it("never prints either disputed name for level 2 on the real data", () => {
      const view = romanceView(real, "coming-home", none);
      expect(view?.levels.map((l) => l.label)).toEqual([
        "Running on Empty",
        "Level 2",
        "Crazy in Love",
        "Hot Together",
      ]);
    });
  });

  describe("raises and lowers", () => {
    it("lists the visible ones in file order, as text", () => {
      const view = romanceView(data, "m1", none);
      expect(view?.moves).toEqual({
        raises: ["Hold hands often."],
        lowers: ["Ignore her texts."],
      });
    });

    it("has no moves while neither list has a visible entry", () => {
      const raw = fixtureRaw();
      raw.romance.raises = [];
      raw.romance.lowers = [];
      expect(romanceView(parseCurated(raw), "m1", none)?.moves).toBeNull();
    });

    it("keeps one list when only the other is empty", () => {
      const raw = fixtureRaw();
      raw.romance.lowers = [];
      expect(romanceView(parseCurated(raw), "m1", none)?.moves).toEqual({
        raises: ["Hold hands often."],
        lowers: [],
      });
    });

    it("adds a raise once its mission is reached", () => {
      expect(romanceView(data, "m4", none)?.moves?.raises).toHaveLength(1);
      expect(romanceView(data, "m5", none)?.moves?.raises).toEqual([
        "Hold hands often.",
        "Rob a bank together.",
      ]);
    });
  });

  describe("stakes", () => {
    it("is absent before its mission and carries no hint of it", () => {
      for (const m of ["m1", "m2", "m3", "m4"]) {
        const view = romanceView(data, m, none);
        expect(view?.stakes, m).toBeNull();
        const json = JSON.stringify(view);
        expect(json).not.toContain("Reach level three");
        expect(json).not.toContain("Mission m7");
        expect(json).not.toContain("romance-stakes");
      }
    });

    it("shows from its mission until its gate is reached, with the badge, heading and lines", () => {
      for (const m of ["m5", "m6"]) {
        expect(romanceView(data, m, none)?.stakes, m).toEqual({
          badge: "Before Mission m7",
          heading: "Reach level 3 first",
          lines: [
            "Reach level three before the talk.",
            "Neglect costs one ending.",
          ],
        });
      }
    });

    it("is gone once lost_at_mission is reached", () => {
      for (const m of ["m7", "m8"]) {
        expect(romanceView(data, m, none)?.stakes, m).toBeNull();
      }
    });

    it("stays up with no lost_at_mission until the end of the story", () => {
      const raw = fixtureRaw();
      delete raw.romance.stakes.lost_at_mission;
      const open = parseCurated(raw);
      expect(romanceView(open, "m8", none)?.stakes).not.toBeNull();
    });

    it("on the real data runs from Ocean Beach until Sunset and not on any other mission", () => {
      const order = (slug: string) =>
        real.missions.find((m) => m.slug === slug)!.order;
      for (const m of real.missions) {
        const view = romanceView(real, m.slug, none);
        const expected =
          order(m.slug) >= order("ocean-beach") &&
          order(m.slug) < order("sunset");
        // Before Coming Home there is no view at all.
        expect(view?.stakes != null, m.slug).toBe(expected);
        if (expected) {
          expect(view?.stakes?.badge).toBe("Before Sunset");
          expect(view?.stakes?.lines[0]).toMatch(/^Right after Sunset, /);
        }
      }
    });
  });

  describe("relationship rows", () => {
    it("lists the flagged items in file order, then the opened flagged optionals", () => {
      expect(rowIds(romanceView(data, "m1", none))).toEqual(["a"]);
      expect(rowIds(romanceView(data, "m2", none))).toEqual(["a", "o3"]);
    });

    it("holds only the flagged rows", () => {
      const ids = rowIds(romanceView(data, "m8", new Set(["a", "o3"])));
      expect(ids).toEqual(["a", "o3"]);
    });

    it("titles the section and counts the ticked rows", () => {
      const rows = romanceView(data, "m2", new Set(["a", "b", "orphan"]))?.rows;
      expect(rows).toMatchObject({
        title: "Relationship rows",
        done: 1,
        total: 2,
      });
      expect(rows?.rows.map((r) => [r.id, r.checked])).toEqual([
        ["a", true],
        ["o3", false],
      ]);
    });

    it("links each row to its item sheet and gives it a countdown chip while it can close", () => {
      const rows = romanceView(data, "m2", none)?.rows?.rows ?? [];
      expect(rows.map((r) => r.href)).toEqual([
        "/checklist/item/a",
        "/checklist/item/o3",
      ]);
      // o3 closes at m7, five missions on; a never closes.
      expect(rows[0].chips).toEqual([]);
      expect(rows[1].chips).toEqual([
        { variant: "countdown", text: "Closes in 5 missions" },
      ]);
    });

    it("drops an unticked row that has closed and keeps a ticked one, counts to match", () => {
      const open = romanceView(data, "m6", none)?.rows;
      expect(open?.rows.map((r) => r.id)).toEqual(["a", "o3"]);
      const unticked = romanceView(data, "m7", none)?.rows;
      expect(unticked?.rows.map((r) => r.id)).toEqual(["a"]);
      expect(unticked).toMatchObject({ done: 0, total: 1 });
      const ticked = romanceView(data, "m7", new Set(["o3"]))?.rows;
      expect(ticked?.rows.map((r) => [r.id, r.checked, r.chips])).toEqual([
        ["a", false, []],
        ["o3", true, []],
      ]);
      expect(ticked).toMatchObject({ done: 1, total: 2 });
    });

    it("has no section while no flagged row is visible", () => {
      const raw = fixtureRaw();
      delete raw.itemFiles.m3.items[0].romance;
      delete raw.missions.missions.find((m) => m.slug === "o3")!.romance;
      expect(romanceView(parseCurated(raw), "m8", none)?.rows).toBeNull();
    });
  });

  describe("locked rows", () => {
    it("counts the hidden flagged rows and names the earliest unlock mission", () => {
      // At m1: o3 opens when m2 is reached.
      const view = romanceView(data, "m1", none);
      expect(view?.locked).toEqual({ count: 1, unlockTitle: "Mission m2" });
    });

    it("has none once every flagged row is visible", () => {
      expect(romanceView(data, "m2", none)?.locked).toBeNull();
    });

    it("counts an item by its own mission and an optional by its anchor, earliest first", () => {
      const raw = fixtureRaw();
      raw.itemFiles.m7.items[0].romance = true; // d, visible m5
      raw.itemFiles.m7.items[1].romance = true; // e, visible m7
      const more = parseCurated(raw);
      expect(romanceView(more, "m1", none)?.locked).toEqual({
        count: 3,
        unlockTitle: "Mission m2",
      });
      expect(romanceView(more, "m2", none)?.locked).toEqual({
        count: 2,
        unlockTitle: "Mission m5",
      });
      expect(romanceView(more, "m5", none)?.locked).toEqual({
        count: 1,
        unlockTitle: "Mission m7",
      });
    });

    it("never counts or names an unflagged hidden row", () => {
      const json = JSON.stringify(romanceView(data, "m1", none));
      expect(json).not.toContain("Item d");
      expect(json).not.toContain("Item e");
      expect(json).not.toContain("o4");
    });

    it("ignores an item's area when counting what is locked", () => {
      const raw = fixtureRaw();
      raw.itemFiles.m7.items[0].romance = true;
      raw.itemFiles.m7.items[0].area = "r2"; // visible m5, the same as the item
      const placed = parseCurated(raw);
      expect(romanceView(placed, "m4", none)?.locked?.count).toBe(1);
      expect(romanceView(placed, "m5", none)?.locked).toBeNull();
    });

    it("on the real data, shows three rows and one locked at Coming Home, unlocking at Ocean Beach", () => {
      const view = romanceView(real, "coming-home", none);
      expect(rowIds(view)).toEqual([
        "house-repairs",
        "relationship-building",
        "buy-lucia-a-necklace",
      ]);
      expect(view?.locked).toEqual({ count: 1, unlockTitle: "Ocean Beach" });
    });
  });
});

describe("romanceView on the real data", () => {
  const mains = real.missions;

  it("names no later main mission except the stakes' own before_gate while it shows", () => {
    for (const current of mains) {
      const view = romanceView(real, current.slug, none);
      const json = JSON.stringify({ ...view, locked: null });
      for (const m of mains) {
        if (m.order <= current.order) continue;
        if (m.slug === "sunset" && view?.stakes) continue;
        expect(json, `${current.slug} leaks ${m.slug}`).not.toContain(m.title);
        expect(json, `${current.slug} leaks ${m.slug}`).not.toContain(
          `"${m.slug}"`,
        );
      }
    }
  });

  it("names no hidden flagged row, only a count", () => {
    for (const current of mains) {
      const view = romanceView(real, current.slug, none);
      const json = JSON.stringify(view);
      for (const item of real.items.filter((i) => i.romance)) {
        const visible =
          real.missions.find((m) => m.slug === item.visible_after_mission)!
            .order <= current.order;
        if (visible) continue;
        expect(json, `${current.slug} leaks ${item.id}`).not.toContain(
          item.title,
        );
        expect(json).not.toContain(`"${item.id}"`);
      }
      for (const o of real.optionalMissions.filter((o) => o.romance)) {
        if (o.opensOrder <= current.order) continue;
        expect(json, `${current.slug} leaks ${o.slug}`).not.toContain(o.title);
        expect(json).not.toContain(`"${o.slug}"`);
      }
    }
  });
});

describe("romanceView typed result", () => {
  it("is a plain serialisable object", () => {
    const view = romanceView(data, "m5", none);
    expect(JSON.parse(JSON.stringify(view))).toEqual(view);
  });
});
