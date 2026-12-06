import { afterEach, describe, expect, it } from "vitest";
import { fixtureData, spotData } from "../test-fixtures/curated";
import { openDatabase, type OpenedDatabase } from "./open";
import {
  createRepository,
  InvalidValueError,
  UnknownRefError,
} from "./repository";
import { tempDbs } from "./test-helpers";

const dbs = tempDbs();
const curated = fixtureData();

const connections: OpenedDatabase[] = [];
afterEach(() => {
  for (const c of connections.splice(0)) c.close();
});

function open(file: string) {
  const opened = openDatabase(file);
  connections.push(opened);
  return { opened, repo: createRepository(opened.db, curated) };
}

function setup() {
  return open(dbs.fresh());
}

describe("progress", () => {
  it("starts with no mission, safe spoilers and the system theme", () => {
    expect(setup().repo.getProgress()).toEqual({
      currentMission: null,
      spoilerMode: "safe",
      theme: "system",
      owns: { ultimate: false, "gta-plus": false },
    });
  });

  it("persists mission, spoiler mode and theme across a reopened connection", () => {
    const file = dbs.fresh();
    const first = open(file);
    first.repo.setCurrentMission("m3");
    first.repo.setSpoilerMode("open");
    first.repo.setTheme("dark");
    first.opened.close();

    expect(open(file).repo.getProgress()).toEqual({
      currentMission: "m3",
      spoilerMode: "open",
      theme: "dark",
      owns: { ultimate: false, "gta-plus": false },
    });
  });

  it("stores each edition apart and leaves the other settings and the mission alone", () => {
    const file = dbs.fresh();
    const first = open(file);
    first.repo.setCurrentMission("m3");
    first.repo.setTheme("dark");
    first.repo.setOwns("ultimate", true);
    expect(first.repo.getProgress().owns).toEqual({
      ultimate: true,
      "gta-plus": false,
    });
    first.repo.setOwns("gta-plus", true);
    first.repo.setOwns("ultimate", false);
    first.opened.close();

    expect(open(file).repo.getProgress()).toEqual({
      currentMission: "m3",
      spoilerMode: "safe",
      theme: "dark",
      owns: { ultimate: false, "gta-plus": true },
    });
  });

  it("sets an edition before onboarding, keeping the mission null", () => {
    const { repo } = setup();
    repo.setOwns("ultimate", true);
    expect(repo.getProgress()).toMatchObject({
      currentMission: null,
      owns: { ultimate: true },
    });
  });

  it.each([
    [
      "edition",
      (r: ReturnType<typeof setup>["repo"]) =>
        r.setOwns("deluxe" as never, true),
    ],
    [
      "ownership",
      (r: ReturnType<typeof setup>["repo"]) =>
        r.setOwns("ultimate", "yes" as never),
    ],
  ])("rejects an invalid %s without writing", (_name, act) => {
    const { repo } = setup();
    expect(() => act(repo)).toThrow(InvalidValueError);
    expect(repo.getProgress().owns).toEqual({
      ultimate: false,
      "gta-plus": false,
    });
  });

  it("keeps the mission when only a setting changes, and the settings when the mission changes", () => {
    const { repo } = setup();
    repo.setSpoilerMode("open");
    expect(repo.getProgress().currentMission).toBeNull();
    repo.setCurrentMission("m2");
    repo.setCurrentMission("m4");
    expect(repo.getProgress()).toMatchObject({
      currentMission: "m4",
      spoilerMode: "open",
    });
  });

  it("rejects an optional mission as the current mission", () => {
    const { repo } = setup();
    expect(() => repo.setCurrentMission("o1")).toThrow(UnknownRefError);
    expect(repo.getProgress().currentMission).toBeNull();
  });

  it("rejects an unknown mission without writing", () => {
    const { repo } = setup();
    repo.setCurrentMission("m2");
    expect(() => repo.setCurrentMission("nope")).toThrow(UnknownRefError);
    expect(repo.getProgress().currentMission).toBe("m2");
  });

  it.each([
    [
      "spoiler mode",
      (r: ReturnType<typeof setup>["repo"]) =>
        r.setSpoilerMode("loud" as never),
    ],
    [
      "theme",
      (r: ReturnType<typeof setup>["repo"]) => r.setTheme("sepia" as never),
    ],
  ])("rejects an invalid %s", (_name, act) => {
    const { repo } = setup();
    expect(() => act(repo)).toThrow(InvalidValueError);
  });
});

describe("item checks", () => {
  it("toggles an item on and off", () => {
    const { repo } = setup();
    expect(repo.toggleItem("a", new Date(5))).toBe(true);
    expect(repo.toggleItem("b")).toBe(true);
    expect(repo.checkedItemIds()).toEqual(new Set(["a", "b"]));
    expect(repo.toggleItem("a")).toBe(false);
    expect(repo.checkedItemIds()).toEqual(new Set(["b"]));
  });

  it("ticks an optional mission's derived row", () => {
    const { repo } = setup();
    expect(repo.toggleItem("o1")).toBe(true);
    expect(repo.checkedItemIds()).toEqual(new Set(["o1"]));
    expect(repo.toggleItem("o1")).toBe(false);
  });

  it("ticks a Fitness challenge's id", () => {
    const { repo } = setup();
    expect(repo.toggleItem("ch1")).toBe(true);
    expect(repo.checkedItemIds()).toEqual(new Set(["ch1"]));
    expect(repo.toggleItem("ch1")).toBe(false);
  });

  it("ticks a trophy's id", () => {
    const { repo } = setup();
    expect(repo.toggleItem("tr1")).toBe(true);
    expect(repo.checkedItemIds()).toEqual(new Set(["tr1"]));
    expect(repo.toggleItem("tr1")).toBe(false);
  });

  it("rejects an unknown item without writing", () => {
    const { repo } = setup();
    expect(() => repo.toggleItem("nope")).toThrow(UnknownRefError);
    expect(repo.checkedItemIds().size).toBe(0);
  });
});

describe("setItemChecked", () => {
  it("is idempotent in both directions", () => {
    const { repo } = setup();
    repo.setItemChecked("a", true, new Date(5));
    repo.setItemChecked("a", true, new Date(9));
    expect(repo.checkedItemIds()).toEqual(new Set(["a"]));
    repo.setItemChecked("a", false);
    repo.setItemChecked("a", false);
    expect(repo.checkedItemIds().size).toBe(0);
  });

  it("keeps the first check time when checked again", () => {
    const file = dbs.fresh();
    const { opened, repo } = open(file);
    repo.setItemChecked("a", true, new Date(5));
    repo.setItemChecked("a", true, new Date(9));
    const row = opened.sqlite
      .prepare("SELECT checked_at FROM item_checks WHERE item_id = 'a'")
      .get() as { checked_at: number };
    expect(row.checked_at).toBe(5);
  });

  it("ticks an optional mission's slug", () => {
    const { repo } = setup();
    repo.setItemChecked("o1", true);
    expect(repo.checkedItemIds()).toEqual(new Set(["o1"]));
  });

  it("ticks a trophy's id", () => {
    const { repo } = setup();
    repo.setItemChecked("tr4", true);
    expect(repo.checkedItemIds()).toEqual(new Set(["tr4"]));
    repo.setItemChecked("tr4", false);
    expect(repo.checkedItemIds().size).toBe(0);
  });

  it("ticks a Fitness challenge's id", () => {
    const { repo } = setup();
    repo.setItemChecked("ch2", true);
    expect(repo.checkedItemIds()).toEqual(new Set(["ch2"]));
    repo.setItemChecked("ch2", false);
    expect(repo.checkedItemIds().size).toBe(0);
  });

  it("ticks a collectible spot's id, and rejects it when the data lists no such spot", () => {
    const opened = openDatabase(dbs.fresh());
    connections.push(opened);
    const withSpots = createRepository(opened.db, spotData());
    withSpots.setItemChecked("sp1-02", true);
    expect(withSpots.checkedItemIds()).toEqual(new Set(["sp1-02"]));
    withSpots.toggleItem("sp3-01");
    expect(withSpots.checkedItemIds()).toEqual(new Set(["sp1-02", "sp3-01"]));
    withSpots.setItemChecked("sp1-02", false);
    expect(withSpots.checkedItemIds()).toEqual(new Set(["sp3-01"]));
    // The default fixture has no spots, so its repository doesn't know the id.
    expect(() => setup().repo.setItemChecked("sp1-02", true)).toThrow(
      UnknownRefError,
    );
  });

  it.each([true, false])("rejects an unknown item (checked=%s)", (checked) => {
    const { repo } = setup();
    expect(() => repo.setItemChecked("nope", checked)).toThrow(UnknownRefError);
    expect(repo.checkedItemIds().size).toBe(0);
  });

  it("rejects a POI id: it is not an item_checks id", () => {
    const { repo } = setup();
    expect(() => repo.setItemChecked("p1", true)).toThrow(UnknownRefError);
    expect(repo.checkedItemIds().size).toBe(0);
  });
});

describe("stat levels", () => {
  it("upserts per character and stat", () => {
    const { repo } = setup();
    repo.setStatLevel("jason", "strength", 2);
    repo.setStatLevel("jason", "strength", 3);
    repo.setStatLevel("lucia", "strength", 1);
    expect(repo.getStatLevels()).toEqual(
      expect.arrayContaining([
        { character: "jason", stat: "strength", level: 3 },
        { character: "lucia", stat: "strength", level: 1 },
      ]),
    );
    expect(repo.getStatLevels()).toHaveLength(2);
  });

  it.each([
    ["level above 4", "jason", "strength", 5],
    ["negative level", "jason", "strength", -1],
    ["fractional level", "jason", "strength", 1.5],
    ["unknown character", "franklin", "strength", 1],
    ["unknown stat", "jason", "stamina", 1],
  ])("rejects %s", (_name, character, stat, level) => {
    const { repo } = setup();
    expect(() =>
      repo.setStatLevel(character as never, stat as never, level),
    ).toThrow(InvalidValueError);
    expect(repo.getStatLevels()).toHaveLength(0);
  });
});

describe("collectible counts", () => {
  it("starts empty", () => {
    const { repo } = setup();
    expect(repo.collectibleCounts()).toEqual(new Map());
  });

  it("upserts per set, 0 and the total included", () => {
    const { repo } = setup();
    repo.setCollectibleCount("s1", 7);
    repo.setCollectibleCount("s1", 9);
    repo.setCollectibleCount("s2", 0);
    repo.setCollectibleCount("s3", 50);
    expect(repo.collectibleCounts()).toEqual(
      new Map([
        ["s1", 9],
        ["s2", 0],
        ["s3", 50],
      ]),
    );
  });

  it("is idempotent for a repeated value and stamps the time", () => {
    const { repo, opened } = setup();
    repo.setCollectibleCount("s1", 7, new Date(1000));
    repo.setCollectibleCount("s1", 7, new Date(2000));
    expect(repo.collectibleCounts()).toEqual(new Map([["s1", 7]]));
    const row = opened.sqlite
      .prepare("select updated_at from collectible_counts where set_id = 's1'")
      .get() as { updated_at: number };
    expect(row.updated_at).toBe(2000);
  });

  it("writes a hidden set's count: the current mission is the caller's gate", () => {
    const { repo } = setup();
    repo.setCollectibleCount("s5", 3);
    expect(repo.collectibleCounts().get("s5")).toBe(3);
  });

  it.each([
    ["negative", -1],
    ["above the total", 21],
    ["fractional", 1.5],
    ["not a number", Number.NaN],
    ["infinite", Number.POSITIVE_INFINITY],
  ])("rejects a count that is %s", (_name, found) => {
    const { repo } = setup();
    expect(() => repo.setCollectibleCount("s1", found)).toThrow(
      InvalidValueError,
    );
    expect(repo.collectibleCounts().size).toBe(0);
  });

  it.each(["nope", "a", "tr1", "m1", "o3", ""])(
    "rejects %j as an unknown collectible set",
    (id) => {
      const { repo } = setup();
      expect(() => repo.setCollectibleCount(id, 1)).toThrow(UnknownRefError);
      expect(repo.collectibleCounts().size).toBe(0);
    },
  );
});

describe("poi visits", () => {
  const found = (repo: ReturnType<typeof setup>["repo"]) =>
    [...repo.poiVisits()].sort();

  it("starts empty", () => {
    expect(setup().repo.poiVisits()).toEqual(new Set());
  });

  it("marks and unmarks discovery POIs", () => {
    const { repo } = setup();
    repo.setPoiFound("lm1", true);
    repo.setPoiFound("ee1", true);
    expect(found(repo)).toEqual(["ee1", "lm1"]);
    repo.setPoiFound("lm1", false);
    expect(found(repo)).toEqual(["ee1"]);
  });

  it("is idempotent in both directions and keeps the first found time", () => {
    const { repo, opened } = setup();
    repo.setPoiFound("vp1", true, new Date(1000));
    repo.setPoiFound("vp1", true, new Date(2000));
    expect(found(repo)).toEqual(["vp1"]);
    const row = opened.sqlite
      .prepare("select found_at from poi_visits where poi_id = 'vp1'")
      .get() as { found_at: number };
    expect(row.found_at).toBe(1000);
    repo.setPoiFound("vp1", false);
    repo.setPoiFound("vp1", false);
    expect(found(repo)).toEqual([]);
  });

  it("writes a hidden POI's mark: the current mission is the caller's gate", () => {
    const { repo } = setup();
    repo.setPoiFound("ee1", true);
    expect(repo.poiVisits().has("ee1")).toBe(true);
  });

  it.each([
    "nope",
    "p1",
    "sh1",
    "sf1",
    "sv1",
    "ac1",
    "a",
    "tr1",
    "m1",
    "s1",
    "",
  ])("rejects %j as not a discovery POI, marking or unmarking", (id) => {
    const { repo } = setup();
    expect(() => repo.setPoiFound(id, true)).toThrow(UnknownRefError);
    expect(() => repo.setPoiFound(id, false)).toThrow(UnknownRefError);
    expect(repo.poiVisits().size).toBe(0);
  });
});

describe("search misses", () => {
  type Row = { query: string; count: number; last_seen: string };
  const rows = (opened: OpenedDatabase) =>
    opened.sqlite
      .prepare(
        "select query, count, last_seen from search_misses order by query",
      )
      .all() as Row[];

  it("writes the first miss with count 1 and the date", () => {
    const { repo, opened } = setup();
    repo.recordSearchMiss("flying car", "2026-12-02");
    expect(rows(opened)).toEqual([
      { query: "flying car", count: 1, last_seen: "2026-12-02" },
    ]);
  });

  it("counts a repeat and moves last_seen", () => {
    const { repo, opened } = setup();
    repo.recordSearchMiss("flying car", "2026-12-02");
    repo.recordSearchMiss("flying car", "2026-12-05");
    repo.recordSearchMiss("other", "2026-12-05");
    expect(rows(opened)).toEqual([
      { query: "flying car", count: 2, last_seen: "2026-12-05" },
      { query: "other", count: 1, last_seen: "2026-12-05" },
    ]);
  });

  it("blocks a new key at 2,000 rows but still counts an existing one", () => {
    const { repo, opened } = setup();
    const insert = opened.sqlite.prepare(
      "insert into search_misses (query, count, last_seen) values (?, 1, '2026-01-01')",
    );
    opened.sqlite.transaction(() => {
      for (let i = 0; i < 2000; i++) insert.run(`q${i}`);
    })();

    repo.recordSearchMiss("brand new", "2026-12-02");
    expect(rows(opened)).toHaveLength(2000);
    expect(rows(opened).some((r) => r.query === "brand new")).toBe(false);

    repo.recordSearchMiss("q7", "2026-12-02");
    expect(rows(opened).find((r) => r.query === "q7")).toEqual({
      query: "q7",
      count: 2,
      last_seen: "2026-12-02",
    });
    expect(rows(opened)).toHaveLength(2000);
  });

  it("admits a new key again once a row is gone", () => {
    const { repo, opened } = setup();
    const insert = opened.sqlite.prepare(
      "insert into search_misses (query, count, last_seen) values (?, 1, '2026-01-01')",
    );
    opened.sqlite.transaction(() => {
      for (let i = 0; i < 2000; i++) insert.run(`q${i}`);
    })();
    opened.sqlite.exec("delete from search_misses where query = 'q0'");
    repo.recordSearchMiss("brand new", "2026-12-02");
    expect(rows(opened)).toHaveLength(2000);
    expect(rows(opened).some((r) => r.query === "brand new")).toBe(true);
  });
});
