import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { fixtureData } from "../lib/test-fixtures/curated";
import { openDatabase } from "../lib/db/open";
import { candidates, sources } from "../lib/db/schema";
import { tempDbs } from "../lib/db/test-helpers";
import { runCli } from "./main";
import { renderReport } from "./report";
import { runScrape } from "./run";
import { createPoliteFetcher } from "./fetch/politeFetch";
import { fakeNetwork } from "./test-helpers";
import { pruneMisses, topMisses, type ReportRow } from "./store";
import type { SourceModule } from "./types";

const dbs = tempDbs();
const curated = fixtureData();
const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const row = (over: Partial<ReportRow>): ReportRow => ({
  candidateId: 1,
  source: "alpha",
  url: "https://alpha.test/p",
  title: "A page",
  remoteModified: "2026-11-25T00:00:00.000Z",
  changeKind: "new",
  gateHint: null,
  missionHint: null,
  diffSummary: null,
  createdAt: new Date("2026-11-25T10:00:00Z"),
  ...over,
});

describe("renderReport", () => {
  it("groups by gate hint then source, with counts, mission labels and snippets", () => {
    const md = renderReport({
      curated,
      since: "2026-11-20",
      generatedAt: new Date("2026-11-26T12:00:00Z"),
      rows: [
        row({ title: "No gate page", url: "https://alpha.test/n" }),
        row({
          source: "beta",
          title: "Gated page",
          url: "https://beta.test/g",
          gateHint: "m7",
          missionHint: "m5,o4",
          changeKind: "modified",
          diffSummary: JSON.stringify({
            headingsAdded: ["Fresh heading"],
            headingsRemoved: ["Old heading"],
            paragraphsAdded: 2,
            paragraphsRemoved: 1,
            snippets: ["Added   line one"],
          }),
        }),
        row({
          source: "alpha",
          title: "Early gate",
          url: "https://alpha.test/e",
          gateHint: "m3",
        }),
      ],
      stats: [
        {
          id: "alpha",
          name: "Alpha",
          discovered: 9,
          fetched: 4,
          unchanged: 3,
          changed: 0,
          new: 2,
          baselined: 1,
          deferred: 5,
          blockedByRobots: 2,
          errors: 1,
          discoveryError: null,
        },
      ],
    });

    expect(md).toContain("# Changed since 2026-11-20");
    expect(md).toContain("| Alpha | 9 | 4 | 3 | 0 | 2 | 1 | 5 | 2 | 1 |");
    // Gates in story order, then rows with no gate hint.
    expect(md.indexOf("## Before Mission m3 (#3)")).toBeLessThan(
      md.indexOf("## Before Mission m7 (#7)"),
    );
    expect(md.indexOf("## Before Mission m7 (#7)")).toBeLessThan(
      md.indexOf("## No gate hint"),
    );
    expect(md).toContain("Missions: Mission m5 (#5), Optional o4 (optional)");
    expect(md).toContain("Headings added: Fresh heading");
    expect(md).toContain("Headings removed: Old heading");
    expect(md).toContain("Paragraphs: +2 / -1");
    expect(md).toContain("> Added line one");
    expect(md).toContain("(modified)");
  });
});

describe("--report-only", () => {
  it("regenerates the report from the database without any network", async () => {
    const file = dbs.fresh();
    const opened = openDatabase(file);
    const mod: SourceModule = {
      id: "fake",
      name: "Fake",
      enabled: true,
      hosts: ["guide.test"],
      method: "sitemap",
      discover: async () => [
        {
          url: "https://guide.test/a",
          body: "<main><h1>Report Page</h1><p>Mission m2 is next.</p></main>",
        },
      ],
    };
    const net = fakeNetwork({});
    await runScrape({
      db: opened.db,
      curated,
      modules: [mod],
      fetcher: createPoliteFetcher({ ...net.deps, defaultIntervalMs: 0 }),
      now: () => new Date("2026-11-25T10:00:00Z"),
    });
    opened.close();

    const reportDir = mkdtempSync(path.join(tmpdir(), "leonida-report-"));
    dirs.push(reportDir);
    const failing = fakeNetwork({}, undefined);
    const lines: string[] = [];
    const code = await runCli(
      ["--report-only", "--since", "2026-11-20"],
      { DATABASE_PATH: file, SCRAPE_REPORT_DIR: reportDir },
      {
        curated,
        now: () => new Date("2026-11-26T12:00:00Z"),
        fetchDeps: failing.deps,
        log: (m) => lines.push(m),
      },
    );

    expect(code).toBe(0);
    expect(failing.calls).toHaveLength(0);
    const dated = readFileSync(
      path.join(reportDir, "changed-since-2026-11-20.md"),
      "utf8",
    );
    expect(dated).toContain("Report Page");
    expect(dated).toContain("## Before Mission m3 (#3)");
    expect(readFileSync(path.join(reportDir, "latest.md"), "utf8")).toBe(dated);
  });

  it("refuses a database that was never migrated", async () => {
    const lines: string[] = [];
    const code = await runCli(
      ["--report-only"],
      { DATABASE_PATH: dbs.empty() },
      {
        curated,
        log: (m) => lines.push(m),
      },
    );
    expect(code).toBe(1);
    expect(lines.join("\n")).toMatch(/pnpm db:migrate/);
  });
});

describe("cli arguments", () => {
  it.each([
    [["--since", "yesterday"], /YYYY-MM-DD/],
    [["--source", "nope"], /Unknown source/],
    [["--bogus"], /Usage/],
    [["--feed-only", "--since", "2026-11-20"], /can't be combined/],
    [["--feed-only", "--source", "ign"], /no enabled source has a feed/],
    [["--backfill", "--since", "2026-11-20"], /--backfill can't be combined/],
    [["--backfill", "--feed-only"], /--backfill can't be combined/],
    [["--max", "5"], /--max only applies with --backfill/],
    [["--backfill", "--max", "0"], /positive whole number/],
    [["--backfill", "--max", "lots"], /positive whole number/],
  ])("rejects %j", async (argv, message) => {
    const lines: string[] = [];
    const dir = mkdtempSync(path.join(tmpdir(), "leonida-report-"));
    dirs.push(dir);
    const code = await runCli(
      argv,
      { DATABASE_PATH: path.join(dir, "x.db") },
      {
        curated,
        log: (m) => lines.push(m),
      },
    );
    expect(code).toBe(1);
    expect(lines.join("\n")).toMatch(message);
    expect(existsSync(path.join(dir, "x.db"))).toBe(false);
  });
});

describe("--feed-only", () => {
  it("runs only the sources that have a feed, stores their candidates and writes no report", async () => {
    const file = dbs.fresh();
    const page = (url: string) => ({
      url,
      body: "<p>Mission m2 opens here.</p>",
    });
    const modFor = (id: string, hasFeed: boolean): SourceModule => ({
      id,
      name: id,
      enabled: true,
      hosts: ["guide.test"],
      method: "sitemap",
      hasFeed,
      discover: async (ctx) => [
        page(`https://${id}.test/p?feedOnly=${ctx.feedOnly}`),
      ],
    });
    const reportDir = mkdtempSync(path.join(tmpdir(), "leonida-report-"));
    dirs.push(reportDir);

    const code = await runCli(
      ["--feed-only"],
      { DATABASE_PATH: file, SCRAPE_REPORT_DIR: reportDir },
      {
        curated,
        modules: [modFor("slow", false), modFor("quick", true)],
        fetchDeps: fakeNetwork({}).deps,
        log: () => {},
      },
    );

    expect(code).toBe(0);
    const opened = openDatabase(file);
    expect(
      opened.db
        .select()
        .from(sources)
        .all()
        .map((r) => r.url),
    ).toEqual(["https://quick.test/p?feedOnly=true"]);
    expect(opened.db.select().from(candidates).all()).toHaveLength(1);
    opened.close();
    expect(existsSync(path.join(reportDir, "latest.md"))).toBe(false);
  });
});

describe("--backfill", () => {
  it("stores the text of never-fetched pages, emits no candidates and writes no report", async () => {
    const file = dbs.fresh();
    const A = "https://guide.test/a";
    const mod: SourceModule = {
      id: "fake",
      name: "Fake",
      enabled: true,
      hosts: ["guide.test"],
      method: "sitemap",
      discover: async () => [
        { url: A, remoteModified: "2026-10-01T00:00:00Z" },
        { url: "https://guide.test/b", remoteModified: "2026-10-02T00:00:00Z" },
      ],
    };
    const net = fakeNetwork({
      [A]: { body: "<main><h1>A</h1><p>Backfilled text.</p></main>" },
      "https://guide.test/b": {
        body: "<main><h1>B</h1><p>Other text.</p></main>",
      },
    });
    const reportDir = mkdtempSync(path.join(tmpdir(), "leonida-report-"));
    dirs.push(reportDir);
    const lines: string[] = [];
    const code = await runCli(
      ["--backfill", "--max", "1"],
      { DATABASE_PATH: file, SCRAPE_REPORT_DIR: reportDir },
      {
        curated,
        modules: [mod],
        fetchDeps: { ...net.deps },
        log: (m) => lines.push(m),
      },
    );

    expect(code).toBe(0);
    expect(lines.join("\n")).toMatch(/up to 1 page fetches per source/);
    expect(existsSync(path.join(reportDir, "latest.md"))).toBe(false);
    const opened = openDatabase(file);
    const rows = opened.db.select().from(sources).all();
    // Newest first: B went before A, and the max of 1 left A for the next call.
    expect(rows.map((r) => [r.url, r.extract !== null])).toEqual([
      ["https://guide.test/b", true],
    ]);
    expect(opened.db.select().from(candidates).all()).toHaveLength(0);
    opened.close();
  });
});

describe("--purge", () => {
  it("deletes one source's pages and candidates, including an id no longer in the registry, and runs nothing else", async () => {
    const file = dbs.fresh();
    const opened = openDatabase(file);
    const modFor = (id: string): SourceModule => ({
      id,
      name: id,
      enabled: true,
      hosts: ["guide.test"],
      method: "sitemap",
      discover: async () => [
        {
          url: `https://guide.test/${id}`,
          body: `<main><h1>${id}</h1><p>Text for ${id}.</p></main>`,
        },
      ],
    });
    const net = fakeNetwork({});
    await runScrape({
      db: opened.db,
      curated,
      modules: [modFor("gone"), modFor("kept")],
      fetcher: createPoliteFetcher({ ...net.deps, defaultIntervalMs: 0 }),
    });
    opened.close();

    const lines: string[] = [];
    const reportDir = mkdtempSync(path.join(tmpdir(), "leonida-report-"));
    dirs.push(reportDir);
    const code = await runCli(
      ["--purge", "gone"],
      { DATABASE_PATH: file, SCRAPE_REPORT_DIR: reportDir },
      {
        curated,
        fetchDeps: net.deps,
        log: (m) => lines.push(m),
      },
    );

    expect(code).toBe(0);
    expect(lines.join("\n")).toContain(
      "purged gone: 1 page(s), 1 candidate(s) deleted",
    );
    expect(existsSync(path.join(reportDir, "latest.md"))).toBe(false);
    const after = openDatabase(file);
    expect(
      after.db
        .select()
        .from(sources)
        .all()
        .map((r) => r.source),
    ).toEqual(["kept"]);
    expect(after.db.select().from(candidates).all()).toHaveLength(1);
    after.close();
  });
});

describe("search misses (ADR 0020)", () => {
  const base = { rows: [], curated, since: "2026-11-25" };
  const generatedAt = new Date("2026-12-02T12:00:00Z");

  /** Writes rows straight into search_misses, as the app's upsert would have. */
  function seed(file: string, misses: [string, number, string][]) {
    const opened = openDatabase(file);
    const insert = opened.sqlite.prepare(
      "insert into search_misses (query, count, last_seen) values (?, ?, ?)",
    );
    for (const m of misses) insert.run(...m);
    opened.close();
  }
  const stored = (file: string) => {
    const opened = openDatabase(file);
    const all = opened.sqlite
      .prepare("select query from search_misses order by query")
      .all() as { query: string }[];
    opened.close();
    return all.map((r) => r.query);
  };
  const reportDir = () => {
    const dir = mkdtempSync(path.join(tmpdir(), "leonida-report-"));
    dirs.push(dir);
    return dir;
  };
  const NOW = new Date("2026-12-02T12:00:00Z");
  // 90 days before 2026-12-02.
  const CUTOFF = "2026-09-03";

  /** A database one release behind: migrated up to 0004, so no search_misses. */
  function dbAt0004(): string {
    const folder = mkdtempSync(path.join(tmpdir(), "leonida-migrations-"));
    dirs.push(folder);
    cpSync(fileURLToPath(new URL("../drizzle", import.meta.url)), folder, {
      recursive: true,
    });
    const journalPath = path.join(folder, "meta", "_journal.json");
    const journal = JSON.parse(readFileSync(journalPath, "utf8"));
    journal.entries = journal.entries.filter(
      (e: { tag: string }) => e.tag <= "0004_poi_visits",
    );
    writeFileSync(journalPath, JSON.stringify(journal));
    const file = dbs.empty();
    const old = new Database(file);
    migrate(drizzle(old), { migrationsFolder: folder });
    old.close();
    return file;
  }

  describe("renderReport", () => {
    it("lists queries with total searches and last seen, under a line saying what the total is", () => {
      const md = renderReport({
        ...base,
        generatedAt,
        misses: [
          { query: "flying car", count: 7, lastSeen: "2026-12-01" },
          { query: "zzzz", count: 2, lastSeen: "2026-11-26" },
        ],
      });
      expect(md).toContain("## Top search misses");
      expect(md).toContain(
        "Total searches since first seen, for queries seen in this window.",
      );
      expect(md).toContain(
        [
          "| Query | Total searches | Last seen |",
          "| --- | --- | --- |",
          "| flying car | 7 | 2026-12-01 |",
          "| zzzz | 2 | 2026-11-26 |",
        ].join("\n"),
      );
      // After the candidate sections.
      expect(md.indexOf("## Top search misses")).toBeGreaterThan(
        md.indexOf("changed page"),
      );
    });

    it("says None for an empty window", () => {
      const md = renderReport({ ...base, generatedAt, misses: [] });
      expect(md).toMatch(/## Top search misses\n[\s\S]*\nNone\n$/);
    });

    it("has no section when the misses weren't read", () => {
      expect(renderReport({ ...base, generatedAt })).not.toContain(
        "search misses",
      );
    });
  });

  describe("topMisses and pruneMisses", () => {
    it("orders by count then query, keeps the window and caps the list", () => {
      const file = dbs.fresh();
      seed(file, [
        ["b", 3, "2026-11-30"],
        ["a", 3, "2026-11-26"],
        ["c", 9, "2026-11-25"],
        ["old", 50, "2026-11-24"],
        ["d", 1, "2026-12-01"],
      ]);
      const opened = openDatabase(file);
      expect(topMisses(opened.db, "2026-11-25").map((m) => m.query)).toEqual([
        "c",
        "a",
        "b",
        "d",
      ]);
      expect(topMisses(opened.db, "2026-11-25", 2).map((m) => m.query)).toEqual(
        ["c", "a"],
      );
      expect(topMisses(opened.db, "2026-11-25")[0]).toEqual({
        query: "c",
        count: 9,
        lastSeen: "2026-11-25",
      });
      opened.close();
    });

    it("deletes rows last seen before the cutoff and keeps the cutoff day", () => {
      const file = dbs.fresh();
      seed(file, [
        ["before", 1, "2026-09-02"],
        ["on", 1, "2026-09-03"],
        ["after", 1, "2026-12-01"],
      ]);
      const opened = openDatabase(file);
      expect(pruneMisses(opened.db, CUTOFF)).toBe(1);
      opened.close();
      expect(stored(file)).toEqual(["after", "on"]);
    });
  });

  describe("runCli", () => {
    const run = (file: string, argv: string[], dir: string) =>
      runCli(
        argv,
        { DATABASE_PATH: file, SCRAPE_REPORT_DIR: dir },
        {
          curated,
          modules: [],
          now: () => NOW,
          fetchDeps: fakeNetwork({}).deps,
          log: () => {},
        },
      );
    const rowsAround = (): [string, number, string][] => [
      ["recent", 4, "2026-11-30"],
      ["stale in window", 1, "2026-09-02"],
      ["on the cutoff", 1, "2026-09-03"],
    ];

    it("reports the misses seen in the window, and a full run then prunes at 90 days", async () => {
      const file = dbs.fresh();
      const dir = reportDir();
      seed(file, rowsAround());

      expect(await run(file, ["--since", "2026-09-01"], dir)).toBe(0);

      const md = readFileSync(
        path.join(dir, "changed-since-2026-09-01.md"),
        "utf8",
      );
      // The report is written before the prune, so it still lists the stale row.
      expect(md).toContain("| stale in window | 1 | 2026-09-02 |");
      expect(md).toContain("| recent | 4 | 2026-11-30 |");
      expect(stored(file)).toEqual(["on the cutoff", "recent"]);
    });

    it("prunes nothing on --report-only", async () => {
      const file = dbs.fresh();
      const dir = reportDir();
      seed(file, rowsAround());
      expect(await run(file, ["--report-only"], dir)).toBe(0);
      expect(readFileSync(path.join(dir, "latest.md"), "utf8")).toContain(
        "| recent | 4 | 2026-11-30 |",
      );
      expect(stored(file)).toHaveLength(3);
    });

    it("prunes nothing and writes no report on --dry-run", async () => {
      const file = dbs.fresh();
      const dir = reportDir();
      seed(file, rowsAround());
      expect(await run(file, ["--dry-run"], dir)).toBe(0);
      expect(existsSync(path.join(dir, "latest.md"))).toBe(false);
      expect(stored(file)).toHaveLength(3);
    });

    it("prunes nothing on --feed-only", async () => {
      const file = dbs.fresh();
      seed(file, rowsAround());
      const feed: SourceModule = {
        id: "quick",
        name: "quick",
        enabled: true,
        hosts: ["guide.test"],
        method: "sitemap",
        hasFeed: true,
        discover: async () => [],
      };
      const code = await runCli(
        ["--feed-only"],
        { DATABASE_PATH: file, SCRAPE_REPORT_DIR: reportDir() },
        {
          curated,
          modules: [feed],
          now: () => NOW,
          fetchDeps: fakeNetwork({}).deps,
          log: () => {},
        },
      );
      expect(code).toBe(0);
      expect(stored(file)).toHaveLength(3);
    });

    it("still reports, with no misses section, on a database that has no search_misses yet", async () => {
      const dir = reportDir();
      expect(await run(dbAt0004(), [], dir)).toBe(0);
      const md = readFileSync(path.join(dir, "latest.md"), "utf8");
      expect(md).toContain("# Changed since");
      expect(md).not.toContain("search misses");
    });
  });
});
