import { renderToStaticMarkup } from "react-dom/server";
import { parse } from "node-html-parser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseCurated, type CuratedData } from "@/lib/curated";
import { loadCurated } from "@/lib/curated-load";
import { isPoiVisible, isVisible } from "@/lib/gates";
import {
  MAX_QUERY_LENGTH,
  missKey,
  searchMatch,
  searchRender,
  searchView,
  type SearchMatch,
  type SearchView,
} from "@/lib/search";
import { fixtureRaw } from "@/lib/test-fixtures/curated";
import {
  bannedAt,
  leakQueries,
  mixedChecked,
  mixedFound,
  visibleTextAt,
  withoutHidden,
} from "@/lib/test-fixtures/hidden";
import { thrownDigest } from "@/lib/test-fixtures/next";

const state = vi.hoisted(() => ({
  current: null as string | null,
  checked: new Set<string>(),
  visits: new Set<string>(),
  spoilerMode: "safe" as "safe" | "open",
  data: null as unknown as CuratedData,
  headers: new Headers(),
  misses: [] as [string, string][],
  recordThrows: false,
}));
const real = loadCurated();

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => state.headers }));
// Outside a request `after` throws; run the callback at once instead, so a
// test sees the write and the page's own try/catch.
vi.mock("next/server", () => ({ after: (task: () => void) => task() }));
vi.mock("@/app/actions", () => ({ setItemChecked: vi.fn() }));
vi.mock("@/app/more/places/actions", () => ({ setPoiFound: vi.fn() }));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => state.data,
  getRepository: () => ({
    getProgress: () => ({
      currentMission: state.current,
      spoilerMode: state.spoilerMode,
    }),
    checkedItemIds: () => state.checked,
    poiVisits: () => state.visits,
    recordSearchMiss: (query: string, today: string) => {
      if (state.recordThrows) throw new Error("database is locked");
      state.misses.push([query, today]);
    },
  }),
}));

const pageModule = await import("./page");
const Search = pageModule.default;

const run = (q?: string | string[]) =>
  Search({ searchParams: Promise.resolve(q === undefined ? {} : { q }) });
const render = async (q?: string | string[]) =>
  renderToStaticMarkup(await run(q));

/** What React writes for text: the same escaping, so an apostrophe still matches. */
const escaped = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;");

/** The header's `small` paragraphs: the eyebrow and the subtitle. */
const smalls = (markup: string) =>
  [...markup.matchAll(/<p class="[^"]*small[^"]*">([^<]*)<\/p>/g)].map(
    (m) => m[1],
  );
const headings = (markup: string) =>
  [...markup.matchAll(/<h2 class="[^"]*">(.*?)<\/h2>/g)].map((m) =>
    // A spot set's heading is a link to its page (ADR 0023).
    m[1].replace(/<[^>]+>/g, ""),
  );

const NOTE =
  "Search looks through the checklist, the optional missions you&#x27;ve opened, the story missions, places, collectible spots and areas you&#x27;ve reached.";

// Early enough that few areas are reached, late enough that the Keys are.
const MISSION = "ambulance-chaser";

// The fixture with aliases (ADR 0020), for the cases the real data has no entry
// for: an unfound and a found easter egg (ee1, visible at m7), a POI alias and
// an item alias.
const fixtureWithAliases = (() => {
  const raw = fixtureRaw();
  raw.itemFiles.m3.items[0].title = "Deja Vu Bike";
  raw.itemFiles.m3.items[0].aliases = ["Two Wheeler"];
  raw.pois.pois.find((p) => p.id === "lm1")!.aliases = ["Quiet Spot"];
  raw.pois.pois.find((p) => p.id === "ee1")!.aliases = ["Secret Tune Spot"];
  return parseCurated(raw);
})();

beforeEach(() => {
  state.current = MISSION;
  state.checked = new Set();
  state.visits = new Set();
  state.spoilerMode = "safe";
  state.data = real;
  state.headers = new Headers();
  state.misses = [];
  state.recordThrows = false;
});

describe("/search", () => {
  it("sends a visitor with no story position to onboarding", async () => {
    state.current = null;
    expect(await thrownDigest(() => run("key"))).toMatch(
      /^NEXT_REDIRECT;.*\/onboarding/,
    );
  });

  it("leaves the tab title to the app: the page sets no metadata", () => {
    expect(pageModule).not.toHaveProperty("metadata");
    expect(pageModule).not.toHaveProperty("generateMetadata");
  });

  it("shows the count, the areas as NavRows, then the groups with done/total", async () => {
    const query = "key";
    const view = searchView(real, MISSION, state.checked, query);
    expect(view.areas.length, "an area matches").toBeGreaterThan(0);
    expect(view.groups.length, "rows match").toBeGreaterThan(0);
    const markup = await render(query);

    expect(smalls(markup)).toEqual(["Map", `${view.count} matches`]);
    expect(markup).toContain(">Search<");
    expect(markup).toContain(">Back to map<");
    expect(markup).toMatch(/<a [^>]*href="\/map"/);
    expect(markup).toMatch(/value="key"/);
    expect(markup).not.toContain("Nothing you");

    // Areas first, with the match count (not done/total), then each group.
    expect(headings(markup)).toEqual([
      "Areas",
      "Places",
      ...view.spots.map((s) => s.name),
      ...(view.missions.length > 0 ? ["Story missions"] : []),
      ...view.groups.map((g) => g.label),
    ]);
    expect(markup).toContain(`>Areas</h2><span class="`);
    for (const area of view.areas) {
      expect(markup).toContain(`href="${area.href}"`);
      expect(markup).toContain(escaped(area.name));
    }
    expect(markup.indexOf("Areas")).toBeLessThan(
      markup.indexOf(view.groups[0].label),
    );
    for (const group of view.groups) {
      expect(markup).toContain(`>${group.done}/${group.total}<`);
      for (const row of group.rows) {
        expect(markup).toContain(escaped(row.title));
        if (row.href) expect(markup).toContain(`href="${row.href}"`);
      }
    }
    const rows = view.groups.flatMap((g) => g.rows);
    // Discovery POIs carry the found checkbox too.
    const discovery = view.pois.filter((p) => p.found !== undefined);
    // So do collectible spots (ADR 0023).
    const spotRows = view.spots.flatMap((s) => s.rows);
    expect(markup.match(/type="checkbox"/g)).toHaveLength(
      rows.length + discovery.length + spotRows.length,
    );
  });

  it("lists the matching places between the areas and the groups, with a count", async () => {
    const view = searchView(real, MISSION, state.checked, "key");
    expect(view.pois.length, "a place matches").toBeGreaterThan(0);
    const markup = await render("key");
    expect(markup).toContain(`>Places</h2><span class="`);
    const places = markup.slice(markup.indexOf('aria-label="Places"'));
    for (const poi of view.pois) {
      if (!poi.spoilered) expect(places).toContain(escaped(poi.name));
    }
    expect(markup.indexOf('aria-label="Areas"')).toBeLessThan(
      markup.indexOf('aria-label="Places"'),
    );
    expect(markup.indexOf('aria-label="Places"')).toBeLessThan(
      markup.indexOf(`aria-label="${view.groups[0].label}"`),
    );
    // The count is the number of matches, not done/total, and the page header
    // counts areas, places and rows together.
    expect(markup).toMatch(
      new RegExp(`>Places</h2><span class="[^"]*">${view.pois.length}<`),
    );
    expect(smalls(markup)).toEqual(["Map", `${view.count} matches`]);
  });

  it("leaves the Places group out when no place matches", async () => {
    const markup = await render("wedding");
    expect(markup).not.toContain('aria-label="Places"');
    expect(headings(markup)).not.toContain("Places");
  });

  it("names the kind on each place's line, not a description", async () => {
    const view = searchView(real, MISSION, state.checked, "key");
    const markup = await render("key");
    for (const poi of view.pois) {
      expect(poi.detail, poi.name).toMatch(/^[A-Z]/);
      expect(markup).toContain(escaped(poi.detail ?? ""));
    }
    expect(view.pois.some((p) => p.kind === "shop")).toBe(true);
    expect(markup).toContain("Shop");
  });

  it("shows a landmark's found checkbox, which posts the POI's id and the state a tap would set", async () => {
    const landmark = real.pois.find(
      (p) => p.kind === "landmark" && isPoiVisible(real, p, MISSION),
    );
    expect(landmark, "a visible landmark").toBeDefined();
    const form = async () =>
      parse(await render(landmark?.name))
        .querySelectorAll("form")
        .find((f) =>
          f.querySelector(`input[name="id"][value="${landmark?.id}"]`),
        );
    const open = await form();
    expect(open?.querySelector("input[type=checkbox]")).not.toBeNull();
    expect(
      open?.querySelector('input[name="checked"]')?.getAttribute("value"),
    ).toBe("true");
    state.visits = new Set([landmark!.id]);
    expect(
      (await form())
        ?.querySelector('input[name="checked"]')
        ?.getAttribute("value"),
    ).toBe("false");
  });

  describe("an easter egg (fixture ee1, visible at m7)", () => {
    const eggForm = async () =>
      parse(await render("hidden tune"))
        .querySelectorAll("form")
        .find((f) => f.querySelector('input[name="id"][value="ee1"]'));

    beforeEach(() => {
      state.data = fixtureWithAliases;
      state.current = "m7";
    });

    it("is matched and listed behind the spoiler bar while unfound", async () => {
      const form = await eggForm();
      expect(form?.querySelector("details")?.hasAttribute("open")).toBe(false);
      expect(form?.querySelector("summary")?.text).toContain("Easter egg");
      expect(
        form?.querySelector("input[type=checkbox]")?.getAttribute("aria-label"),
      ).toBe("Easter egg");
    });

    it("shows its name plainly once found", async () => {
      state.visits = new Set(["ee1"]);
      const form = await eggForm();
      expect(form?.querySelector("details")).toBeNull();
      expect(form?.text).toContain("Place ee1");
    });

    it("shows no bar in open spoiler mode", async () => {
      state.spoilerMode = "open";
      expect((await eggForm())?.querySelector("details")).toBeNull();
    });

    it("is not matched before its mission, found mark or not", async () => {
      state.current = "m5";
      state.visits = new Set(["ee1"]);
      const markup = await render("hidden tune");
      expect(markup).toContain("Nothing you&#x27;ve reached matches");
      expect(markup).not.toContain("Place ee1");
      expect(markup).not.toContain('aria-label="Places"');
    });
  });

  describe("aliases (ADR 0020)", () => {
    beforeEach(() => {
      state.data = fixtureWithAliases;
      state.current = "m3";
    });

    // The query is echoed in the field; every other mention is a leak.
    const withoutEcho = (markup: string, q: string) =>
      markup.replace(`value="${escaped(q)}"`, "");

    it("finds an item by an alias and shows the row as for its title, with no alias on it", async () => {
      const byAlias = await render("two wheeler");
      expect(byAlias).toContain("Deja Vu Bike");
      expect(byAlias).toContain('href="/checklist/item/a"');
      expect(withoutEcho(byAlias, "two wheeler")).not.toContain("Two Wheeler");
      const byTitle = await render("deja vu bike");
      const rowOf = (markup: string) =>
        markup.slice(markup.indexOf('aria-label="General"'));
      expect(rowOf(byAlias)).toBe(rowOf(byTitle));
    });

    it("finds a place by an alias and shows its name, never the alias", async () => {
      const markup = await render("quiet spot");
      expect(markup).toContain("Place lm1");
      expect(withoutEcho(markup, "quiet spot")).not.toContain("Quiet Spot");
    });

    it("does not find a hidden place's alias and does not name it", async () => {
      const markup = await render("secret tune");
      expect(markup).toContain("Nothing you&#x27;ve reached matches");
      expect(withoutEcho(markup, "secret tune")).not.toContain(
        "Secret Tune Spot",
      );
    });
  });

  describe("story missions (ADR 0020, amended 2026-12-04)", () => {
    const OBJECTIVE = "find donnie's package";

    it("lists a reached mission found by its in-game objective as plain text: its title and line, no link, no checkbox", async () => {
      state.current = "clean-up-after-donnie";
      const view = searchView(real, state.current, state.checked, OBJECTIVE);
      expect(view.missions).toHaveLength(1);
      const markup = await render(OBJECTIVE);
      const root = parse(markup);

      expect(headings(markup)).toEqual(["Story missions"]);
      expect(markup).toMatch(
        />Story missions<\/h2><span class="[^"]*">1<\/span>/,
      );
      expect(smalls(markup)).toEqual(["Map", "1 match"]);
      const section = root.querySelector(
        'section[aria-label="Story missions"]',
      );
      expect(section?.text).toContain("Clean Up After Donnie");
      expect(section?.text).toContain(
        "A package Donnie is waiting on has gone missing by the river, and Jason has to track it down.",
      );
      // There is no mission page: nothing to follow, nothing to tick.
      expect(section?.querySelectorAll("a")).toHaveLength(0);
      expect(section?.querySelectorAll("input")).toHaveLength(0);
      // The alias is search-only: it is not on the page apart from the echoed query.
      const body = markup
        .replace(`value="${escaped(OBJECTIVE)}"`, "")
        .toLowerCase();
      expect(body).not.toContain("find donnie");
      expect(markup).not.toContain("Nothing you");
    });

    it("sits after the places and spots and before the checklist groups", async () => {
      state.current = "ambulance-chaser";
      const view = searchView(real, state.current, state.checked, "jason");
      expect(view.missions.length, "a mission matches").toBeGreaterThan(0);
      expect(view.groups.length, "a row matches").toBeGreaterThan(0);
      const markup = await render("jason");
      expect(markup.indexOf('aria-label="Story missions"')).toBeLessThan(
        markup.indexOf(`aria-label="${view.groups[0].label}"`),
      );
      expect(smalls(markup)).toEqual(["Map", `${view.count} matches`]);
    });

    it.each([
      ["buck-me", "the other mission of its parallel group, which comes first"],
      ["coming-home", "the mission before the group"],
    ])("shows nothing for the objective at %s: %s", async (current) => {
      state.current = current;
      const markup = await render(OBJECTIVE);
      expect(headings(markup)).toEqual([]);
      expect(markup).toContain(
        "Nothing you&#x27;ve reached matches “find donnie&#x27;s package”.",
      );
      expect(markup).not.toContain("Clean Up After Donnie");
    });

    it("renders a later mission's title and description nowhere, in its chapter or past it", async () => {
      state.current = "coming-home";
      const at = real.missions.find((m) => m.slug === "coming-home")!.order;
      const later = real.missions.filter(
        (m) => m.order > at && m.description !== null,
      );
      expect(later.length).toBeGreaterThan(0);
      for (const m of later) {
        for (const query of [m.title, m.description as string]) {
          const markup = await render(query);
          // A reached mission may share the query's words; it never shows the later one.
          const start = markup.indexOf('aria-label="Story missions"');
          const section =
            start < 0
              ? ""
              : markup.slice(start, markup.indexOf("</section>", start));
          expect(section, query).not.toContain(escaped(m.title));
          expect(section, query).not.toContain(
            escaped(m.description as string),
          );
        }
      }
    });
  });

  it('says "1 match" for exactly one', async () => {
    const item = real.items.find(
      (i) =>
        isVisible(real, i, MISSION) &&
        searchView(real, MISSION, new Set(), i.title).count === 1,
    );
    expect(item, "a visible item with a unique title").toBeDefined();
    const markup = await render(item?.title);
    expect(smalls(markup)).toEqual(["Map", "1 match"]);
    expect(markup).toContain(escaped(item?.title ?? ""));
  });

  it("reads the same sentence and note for a query with no matches", async () => {
    const markup = await render("zzzz qqqq");
    expect(smalls(markup)).toEqual(["Map", "No matches"]);
    expect(markup).toContain(
      "Nothing you&#x27;ve reached matches “zzzz qqqq”.",
    );
    expect(markup).toContain(NOTE);
    expect(markup).not.toContain('type="checkbox"');
    expect(headings(markup)).toEqual([]);
  });

  it.each([
    ["no q at all", undefined],
    ["an empty q", ""],
    ["only spaces", "   "],
    ["only punctuation", "?!"],
  ])(
    "shows the header, the back link and the field for %s, and nothing else",
    async (_name, q) => {
      const markup = await render(q);
      expect(smalls(markup)).toEqual(["Map"]);
      expect(markup).toContain(">Search<");
      expect(markup).toContain(">Back to map<");
      expect(markup).toContain('role="search"');
      expect(markup).not.toContain("No matches");
      expect(markup).not.toContain("Nothing you");
      expect(markup).not.toContain("Search looks through");
      expect(markup).not.toContain('type="checkbox"');
      expect(headings(markup)).toEqual([]);
    },
  );

  it("renders a query with markup in it as text, never as markup", async () => {
    const markup = await render("<b>zzqq</b>");
    expect(markup).toContain("matches “&lt;b&gt;zzqq&lt;/b&gt;”.");
    expect(markup).not.toContain("<b>");
    expect(parse(markup).querySelector("b")).toBeNull();
    expect(
      parse(markup).querySelector("input[name=q]")?.getAttribute("value"),
    ).toBe("<b>zzqq</b>");
  });

  it("takes the first q when the parameter repeats", async () => {
    expect(await render(["zzzz", "keys"])).toContain("matches “zzzz”.");
  });

  it("keeps the query in a labelled search input of a GET form", async () => {
    const root = parse(await render("Keys, please"));
    const form = root.querySelector("form[role=search]");
    expect(form?.getAttribute("method")).toBe("get");
    expect(form?.getAttribute("action")).toBe("/search");
    const input = form?.querySelector("input");
    expect(input?.getAttribute("type")).toBe("search");
    expect(input?.getAttribute("name")).toBe("q");
    expect(input?.getAttribute("value")).toBe("Keys, please");
    expect(input?.getAttribute("aria-label")).toBeTruthy();
    expect(input?.getAttribute("placeholder")).toBe(
      "Search what you've reached",
    );
    expect(form?.querySelector("button[type=submit]")?.text).toBe("Search");
  });

  it("shows a ticked result as checked", async () => {
    const view = searchView(real, MISSION, new Set(), "key");
    const row = view.groups[0].rows[0];
    state.checked = new Set([row.id]);
    const root = parse(await render("key"));
    const ids = root
      .querySelectorAll('input[name="id"]')
      .map((el) => el.getAttribute("value"));
    const at = ids.indexOf(row.id);
    expect(at).toBeGreaterThan(-1);
    expect(
      root.querySelectorAll("input[type=checkbox]")[at].hasAttribute("checked"),
    ).toBe(true);
  });

  it("posts a visible result's id with the state a tick would set", async () => {
    const row = searchView(real, MISSION, new Set(), "key").groups[0].rows[0];
    const rowForm = async () => {
      const root = parse(await render("key"));
      const id = root
        .querySelectorAll('input[name="id"]')
        .find((el) => el.getAttribute("value") === row.id);
      return id?.parentNode;
    };

    const open = await rowForm();
    expect(open?.querySelector("input[type=checkbox]")).not.toBeNull();
    expect(
      open?.querySelector('input[name="checked"]')?.getAttribute("value"),
    ).toBe("true");

    state.checked = new Set([row.id]);
    expect(
      (await rowForm())
        ?.querySelector('input[name="checked"]')
        ?.getAttribute("value"),
    ).toBe("false");
  });
});

describe("/search zero-result log (ADR 0020)", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("logs a nonsense query under its normalised key and the UTC date", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-02T23:59:00Z"));
    await render("  ZZZZ,  Qqqq! ");
    expect(state.misses).toEqual([["zzzz qqqq", "2026-12-02"]]);
  });

  it("logs a hidden title the same way, under the same key shape", async () => {
    const hidden = real.items.find(
      (i) =>
        !isVisible(real, i, MISSION) &&
        searchView(real, MISSION, state.checked, i.title).count === 0,
    );
    expect(hidden, "a hidden item no visible text matches").toBeDefined();
    await render(hidden?.title);
    await render("zzzz qqqq");
    expect(state.misses.map(([key]) => key)).toEqual([
      missKey(hidden?.title ?? ""),
      "zzzz qqqq",
    ]);
    for (const [key] of state.misses) expect(key).toMatch(/^[\p{L}\p{N} ]+$/u);
  });

  it("keys a long query on its first 100 characters", async () => {
    await render("z".repeat(300));
    expect(state.misses.map(([key]) => key)).toEqual(["z".repeat(100)]);
  });

  it("does not log a query that has matches", async () => {
    await render("key");
    expect(state.misses).toEqual([]);
  });

  it.each([
    ["no q at all", undefined],
    ["an empty q", ""],
    ["only spaces", "   "],
    ["only punctuation", "?!"],
  ])("does not log %s", async (_name, q) => {
    await render(q);
    expect(state.misses).toEqual([]);
  });

  it.each([
    ["next-router-prefetch", "1"],
    ["purpose", "prefetch"],
  ])("does not log a prefetch (%s: %s)", async (name, value) => {
    state.headers = new Headers({ [name]: value });
    await render("zzzz qqqq");
    expect(state.misses).toEqual([]);
  });

  it("does not log without a story position", async () => {
    state.current = null;
    await thrownDigest(() => run("zzzz qqqq"));
    expect(state.misses).toEqual([]);
  });

  it("renders the same page when the write fails as when it succeeds", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const ok = await render("zzzz qqqq");
    expect(state.misses).toHaveLength(1);
    state.recordThrows = true;
    const failed = await render("zzzz qqqq");
    expect(failed).toBe(ok);
    expect(error).toHaveBeenCalledTimes(1);
    state.misses = [];
    state.headers = new Headers({ "next-router-prefetch": "1" });
    expect(await render("zzzz qqqq")).toBe(ok);
  });
});

describe("/search leaks nothing past the current mission", () => {
  // The page reads curated data only through getCurated(), mocked to
  // `state.data`. Each mission and query is rendered on the real data and on
  // the reference with no hidden text at all (lib/test-fixtures/hidden.ts);
  // the two pages must be the same string, nothing normalised. The echoed
  // query and the gate stamp are the same on both sides. The full set runs;
  // no sampling.
  it(
    "renders the same on the full data as on data with no hidden text, and names no hidden text, at every mission",
    // The researched POIs (v6 step 2b) add their hidden names and ids to the
    // queries, so the full run takes minutes.
    { timeout: 480_000 },
    async () => {
      const checked = mixedChecked(real);
      // Stored found marks that also hold hidden POI ids, as ticks do.
      const mixed = mixedFound(real);
      // And a pass with no POI found, so every easter egg shows its spoiler
      // bar at every mission and query, not just the unfound third of the mix.
      const visitPasses = [mixed, new Set<string>()];
      const leaks: string[] = [];
      let pagesChecked = 0;
      let checkboxPages = 0;

      // The page's markup is a function of the SearchView it is given and
      // nothing else (it reads no other state), so a page is rendered once per
      // distinct view: a query whose results are the same at two missions
      // shares one render. The key is the view's full serialisation, not a
      // hash, so two views that differ can't share a key. Every hit counts as a
      // page checked against its own mission's banned list; every
      // CHECK_EVERY-th hit is rendered again and must equal the cached markup,
      // which fails the test if the page ever reads more than the view. So
      // where the full and bare views are equal the bare page is the cached
      // full page, and full-vs-bare proves only that the views match; a leak
      // the page added on its own would be caught by the banned scan or the
      // re-render check.
      const CHECK_EVERY = 100;
      const rendered = new Map<
        string,
        { html: string; body: number; hasCheckbox: boolean }
      >();
      // The distinct cut bodies, numbered: a body is scanned once per mission.
      const bodies: string[] = [];
      const segments: string[][] = [];
      const bodyIds = new Map<string, number>();
      let hits = 0;
      const renderOnce = async (
        view: SearchView,
        renderNow: () => Promise<string>,
        failures: string[],
      ) => {
        const key = JSON.stringify(view);
        const hit = rendered.get(key);
        if (hit !== undefined) {
          if (++hits % CHECK_EVERY === 0 && (await renderNow()) !== hit.html) {
            failures.push(`render cache: same view, different page for ${key}`);
          }
          return hit;
        }
        const html = await renderNow();
        // The echoed query is the one thing the page repeats from the visitor:
        // the input's value and the no-match sentence. Only those two spots
        // are cut, so a result row that names the query's own text still shows.
        // The page echoes the query cut at 100 characters, as searchView does.
        const echo = escaped(
          [...view.query].slice(0, MAX_QUERY_LENGTH).join(""),
        );
        const body = html
          .replace(`value="${echo}"`, "")
          .replace(`matches “${echo}”.`, "");
        let id = bodyIds.get(body);
        if (id === undefined) {
          id = bodies.push(body) - 1;
          bodyIds.set(body, id);
        }
        const entry = {
          html,
          body: id,
          hasCheckbox: html.includes('type="checkbox"'),
        };
        rendered.set(key, entry);
        return entry;
      };

      // Canary: dropping one visible matching item from the reference must
      // show. If it doesn't, the data swap is dead and every equality is vacuous.
      const visibleItem = real.items.find((i) => isVisible(real, i, MISSION));
      expect(visibleItem, "a visible item").toBeDefined();
      const reference = withoutHidden(real, MISSION);
      const missing = {
        ...reference,
        items: reference.items.filter((i) => i.id !== visibleItem?.id),
      };
      state.checked = checked;
      state.visits = mixed;
      state.data = real;
      const withItem = await render(visibleItem?.title);
      state.data = missing;
      expect(await render(visibleItem?.title)).not.toBe(withItem);

      // The same for a visible POI: dropping it from the reference must show.
      const visiblePoi = real.pois.find((p) => isPoiVisible(real, p, MISSION));
      expect(visiblePoi, "a visible POI").toBeDefined();
      state.data = real;
      const withPoi = await render(visiblePoi?.name);
      state.data = {
        ...reference,
        pois: reference.pois.filter((p) => p.id !== visiblePoi?.id),
      };
      expect(await render(visiblePoi?.name)).not.toBe(withPoi);

      for (const mission of real.missions) {
        state.current = mission.slug;
        state.checked = checked;
        const ref = withoutHidden(real, mission.slug);
        const visibleText = visibleTextAt(real, mission.slug);
        // Hidden text that no visible text contains, escaped once per mission
        // rather than once per render.
        const banned = bannedAt(real, mission.slug)
          .filter(([, text]) => !visibleText.some((s) => s.includes(text)))
          .map(([kind, text]) => [kind, text, escaped(text)] as const);
        // Most queries match nothing and render the same body once the echo is
        // cut, so the banned texts a body carries are scanned once per body and
        // recorded again for each query that renders it. A body is scanned by
        // its segments between "<" and ">": an escaped text holds neither, so
        // it can only match inside one segment, and a segment shared by many
        // bodies (a row, a tag) is scanned once per mission.
        const carried = new Map<number, (typeof banned)[number][]>();
        const inSegment = new Map<string, (typeof banned)[number][]>();
        const scan = (id: number) => {
          const seen = new Set<(typeof banned)[number]>();
          for (const segment of (segments[id] ??= bodies[id].split(/[<>]/))) {
            let hit = inSegment.get(segment);
            if (hit === undefined) {
              hit = banned.filter(([, , html]) => segment.includes(html));
              inSegment.set(segment, hit);
            }
            for (const entry of hit) seen.add(entry);
          }
          return banned.filter((entry) => seen.has(entry));
        };

        for (const query of new Set(leakQueries(real, mission.slug))) {
          // The match reads no found marks, so it is made once per data set and
          // rendered once per found state, as lib/search.test.ts does.
          const fullMatch = searchMatch(real, mission.slug, query);
          const bareMatch = searchMatch(ref, mission.slug, query);
          for (const visits of visitPasses) {
            state.visits = visits;
            const where = `${mission.slug}${visits === mixed ? "" : " (none found)"}`;
            const page = async (data: CuratedData, match: SearchMatch) => {
              state.data = data;
              return renderOnce(
                searchRender(
                  data,
                  mission.slug,
                  match,
                  checked,
                  visits,
                  state.spoilerMode,
                ),
                () => render(query),
                leaks,
              );
            };
            const markup = await page(real, fullMatch);
            const bare = await page(ref, bareMatch);
            pagesChecked += 2;
            if (markup.hasCheckbox) checkboxPages++;
            if (markup.html !== bare.html) {
              leaks.push(`${where}: differs on "${query}"`);
            }
            let found = carried.get(markup.body);
            if (found === undefined) {
              found = scan(markup.body);
              carried.set(markup.body, found);
            }
            for (const [kind, text] of found) {
              leaks.push(`${where}: ${kind} "${text}" for "${query}"`);
            }
          }
        }
      }
      expect(pagesChecked).toBeGreaterThan(10_000);
      // Some queries must reach result rows, or the comparison sees only the
      // no-match page.
      expect(checkboxPages).toBeGreaterThan(0);
      expect(leaks).toEqual([]);
    },
  );
});
