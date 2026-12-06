import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { runMigrateScript, tempDbs } from "./test-helpers";

const dbs = tempDbs();

const APP_TABLES = [
  "candidates",
  "collectible_counts",
  "item_checks",
  "poi_visits",
  "progress",
  "search_misses",
  "sources",
  "stat_levels",
];

function tableNames(file: string): string[] {
  const sqlite = new Database(file, { readonly: true });
  try {
    return sqlite
      .prepare(
        "select name from sqlite_master where type = 'table' and name not like 'sqlite_%' and name not like '\\_\\_%' escape '\\' order by name",
      )
      .all()
      .map((r) => (r as { name: string }).name);
  } finally {
    sqlite.close();
  }
}

// Spawns `node scripts/migrate.mjs`; the default 5 s timeout flakes when the suite runs in parallel.
describe("db:migrate script", { timeout: 30_000 }, () => {
  it("builds every table from an empty path and is a no-op when re-run", () => {
    const file = dbs.empty();

    runMigrateScript(file);
    expect(tableNames(file)).toEqual(APP_TABLES);

    const sqlite = new Database(file);
    sqlite.exec(
      "insert into item_checks (item_id, checked_at) values ('keep-me', 1)",
    );
    expect(sqlite.pragma("journal_mode", { simple: true })).toBe("wal");
    sqlite.close();

    runMigrateScript(file);
    expect(tableNames(file)).toEqual(APP_TABLES);
    const after = new Database(file, { readonly: true });
    expect(after.prepare("select item_id from item_checks").all()).toEqual([
      { item_id: "keep-me" },
    ]);
    after.close();
  });

  it("upgrades a database from before the workouts drop, keeping its other data", () => {
    const folder = mkdtempSync(join(tmpdir(), "leonida-migrations-"));
    const file = dbs.empty();
    try {
      // Migrations as of release 0.1.0: everything before 0002_drop_workouts.
      cpSync(fileURLToPath(new URL("../../drizzle", import.meta.url)), folder, {
        recursive: true,
      });
      const journalPath = join(folder, "meta", "_journal.json");
      const journal = JSON.parse(readFileSync(journalPath, "utf8"));
      journal.entries = journal.entries.filter(
        (e: { tag: string }) => e.tag < "0002",
      );
      writeFileSync(journalPath, JSON.stringify(journal));

      const old = new Database(file);
      migrate(drizzle(old), { migrationsFolder: folder });
      old.exec(
        "insert into workouts (character, stat, at) values ('jason', 'strength', 1);" +
          "insert into item_checks (item_id, checked_at) values ('keep-me', 1);" +
          "insert into stat_levels (character, stat, level, updated_at) values ('lucia', 'focus', 3, 1)",
      );
      old.close();
      expect(tableNames(file)).toContain("workouts");

      runMigrateScript(file);

      expect(tableNames(file)).toEqual(APP_TABLES);
      const after = new Database(file, { readonly: true });
      expect(after.prepare("select item_id from item_checks").all()).toEqual([
        { item_id: "keep-me" },
      ]);
      expect(
        after.prepare("select character, stat, level from stat_levels").all(),
      ).toEqual([{ character: "lucia", stat: "focus", level: 3 }]);
      after.close();
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("upgrades a database at 0002 with data, keeping it and adding an empty collectible_counts", () => {
    const folder = mkdtempSync(join(tmpdir(), "leonida-migrations-"));
    const file = dbs.empty();
    try {
      cpSync(fileURLToPath(new URL("../../drizzle", import.meta.url)), folder, {
        recursive: true,
      });
      const journalPath = join(folder, "meta", "_journal.json");
      const journal = JSON.parse(readFileSync(journalPath, "utf8"));
      journal.entries = journal.entries.filter(
        (e: { tag: string }) => e.tag <= "0002_drop_workouts",
      );
      writeFileSync(journalPath, JSON.stringify(journal));

      const old = new Database(file);
      migrate(drizzle(old), { migrationsFolder: folder });
      old.exec(
        "insert into progress (id, current_mission, updated_at) values (1, 'gone-fishing', 1);" +
          "insert into item_checks (item_id, checked_at) values ('keep-me', 1);" +
          "insert into stat_levels (character, stat, level, updated_at) values ('lucia', 'focus', 3, 1)",
      );
      old.close();
      expect(tableNames(file)).not.toContain("collectible_counts");

      runMigrateScript(file);

      expect(tableNames(file)).toEqual(APP_TABLES);
      const after = new Database(file, { readonly: true });
      expect(
        after.prepare("select current_mission from progress").all(),
      ).toEqual([{ current_mission: "gone-fishing" }]);
      expect(after.prepare("select item_id from item_checks").all()).toEqual([
        { item_id: "keep-me" },
      ]);
      expect(
        after.prepare("select character, stat, level from stat_levels").all(),
      ).toEqual([{ character: "lucia", stat: "focus", level: 3 }]);
      expect(after.prepare("select * from collectible_counts").all()).toEqual(
        [],
      );
      expect(after.prepare("select * from poi_visits").all()).toEqual([]);
      after.close();
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("upgrades a database at 0003 with data, keeping it and adding an empty poi_visits", () => {
    const folder = mkdtempSync(join(tmpdir(), "leonida-migrations-"));
    const file = dbs.empty();
    try {
      cpSync(fileURLToPath(new URL("../../drizzle", import.meta.url)), folder, {
        recursive: true,
      });
      const journalPath = join(folder, "meta", "_journal.json");
      const journal = JSON.parse(readFileSync(journalPath, "utf8"));
      journal.entries = journal.entries.filter(
        (e: { tag: string }) => e.tag <= "0003_collectible_counts",
      );
      writeFileSync(journalPath, JSON.stringify(journal));

      const old = new Database(file);
      migrate(drizzle(old), { migrationsFolder: folder });
      old.exec(
        "insert into progress (id, current_mission, updated_at) values (1, 'gone-fishing', 1);" +
          "insert into item_checks (item_id, checked_at) values ('keep-me', 1);" +
          "insert into stat_levels (character, stat, level, updated_at) values ('lucia', 'focus', 3, 1);" +
          "insert into collectible_counts (set_id, found, updated_at) values ('keep-set', 4, 1)",
      );
      old.close();
      expect(tableNames(file)).not.toContain("poi_visits");

      runMigrateScript(file);

      expect(tableNames(file)).toEqual(APP_TABLES);
      const after = new Database(file, { readonly: true });
      expect(
        after.prepare("select current_mission from progress").all(),
      ).toEqual([{ current_mission: "gone-fishing" }]);
      expect(after.prepare("select item_id from item_checks").all()).toEqual([
        { item_id: "keep-me" },
      ]);
      expect(
        after.prepare("select character, stat, level from stat_levels").all(),
      ).toEqual([{ character: "lucia", stat: "focus", level: 3 }]);
      expect(
        after.prepare("select set_id, found from collectible_counts").all(),
      ).toEqual([{ set_id: "keep-set", found: 4 }]);
      expect(after.prepare("select * from poi_visits").all()).toEqual([]);
      after.close();
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("upgrades a database at 0004 with data, keeping it and adding an empty search_misses", () => {
    const folder = mkdtempSync(join(tmpdir(), "leonida-migrations-"));
    const file = dbs.empty();
    try {
      cpSync(fileURLToPath(new URL("../../drizzle", import.meta.url)), folder, {
        recursive: true,
      });
      const journalPath = join(folder, "meta", "_journal.json");
      const journal = JSON.parse(readFileSync(journalPath, "utf8"));
      journal.entries = journal.entries.filter(
        (e: { tag: string }) => e.tag <= "0004_poi_visits",
      );
      writeFileSync(journalPath, JSON.stringify(journal));

      const old = new Database(file);
      migrate(drizzle(old), { migrationsFolder: folder });
      old.exec(
        "insert into progress (id, current_mission, updated_at) values (1, 'gone-fishing', 1);" +
          "insert into item_checks (item_id, checked_at) values ('keep-me', 1);" +
          "insert into stat_levels (character, stat, level, updated_at) values ('lucia', 'focus', 3, 1);" +
          "insert into collectible_counts (set_id, found, updated_at) values ('keep-set', 4, 1);" +
          "insert into poi_visits (poi_id, found_at) values ('keep-poi', 1)",
      );
      old.close();
      expect(tableNames(file)).not.toContain("search_misses");

      runMigrateScript(file);

      expect(tableNames(file)).toEqual(APP_TABLES);
      const after = new Database(file, { readonly: true });
      expect(
        after.prepare("select current_mission from progress").all(),
      ).toEqual([{ current_mission: "gone-fishing" }]);
      expect(after.prepare("select item_id from item_checks").all()).toEqual([
        { item_id: "keep-me" },
      ]);
      expect(
        after.prepare("select character, stat, level from stat_levels").all(),
      ).toEqual([{ character: "lucia", stat: "focus", level: 3 }]);
      expect(
        after.prepare("select set_id, found from collectible_counts").all(),
      ).toEqual([{ set_id: "keep-set", found: 4 }]);
      expect(after.prepare("select poi_id from poi_visits").all()).toEqual([
        { poi_id: "keep-poi" },
      ]);
      expect(after.prepare("select * from search_misses").all()).toEqual([]);
      after.close();
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("upgrades a database at 0005 with a progress row, keeping it and defaulting both editions to unowned", () => {
    const folder = mkdtempSync(join(tmpdir(), "leonida-migrations-"));
    const file = dbs.empty();
    try {
      cpSync(fileURLToPath(new URL("../../drizzle", import.meta.url)), folder, {
        recursive: true,
      });
      const journalPath = join(folder, "meta", "_journal.json");
      const journal = JSON.parse(readFileSync(journalPath, "utf8"));
      journal.entries = journal.entries.filter(
        (e: { tag: string }) => e.tag <= "0005_search_misses",
      );
      writeFileSync(journalPath, JSON.stringify(journal));

      const old = new Database(file);
      migrate(drizzle(old), { migrationsFolder: folder });
      old.exec(
        "insert into progress (id, current_mission, theme, updated_at) values (1, 'gone-fishing', 'dark', 1);" +
          "insert into item_checks (item_id, checked_at) values ('keep-me', 1)",
      );
      old.close();

      runMigrateScript(file);

      const after = new Database(file, { readonly: true });
      expect(
        after
          .prepare(
            "select current_mission, theme, owns_ultimate, owns_gta_plus from progress",
          )
          .all(),
      ).toEqual([
        {
          current_mission: "gone-fishing",
          theme: "dark",
          owns_ultimate: 0,
          owns_gta_plus: 0,
        },
      ]);
      expect(after.prepare("select item_id from item_checks").all()).toEqual([
        { item_id: "keep-me" },
      ]);
      after.close();
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("fails without DATABASE_PATH", () => {
    expect(() => runMigrateScript()).toThrow();
  });
});
