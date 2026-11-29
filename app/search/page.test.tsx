import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { parse } from "node-html-parser";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setItemChecked } from "@/app/actions";
import { ChecklistRow } from "@/components/ChecklistRow/ChecklistRow";
import { CATEGORIES, type CuratedData } from "@/lib/curated";
import { loadCurated } from "@/lib/curated-load";
import { isAreaVisible, isTickable, isVisible } from "@/lib/gates";
import { MAX_QUERY_LENGTH, searchView } from "@/lib/search";
import {
  leakQueries,
  mixedChecked,
  withoutHidden,
} from "@/lib/test-fixtures/hidden";
import { SectionRows } from "../SectionRows";

const state = vi.hoisted(() => ({
  current: null as string | null,
  checked: new Set<string>(),
  data: null as unknown as CuratedData,
}));
const real = loadCurated();

vi.mock("server-only", () => ({}));
vi.mock("@/app/actions", () => ({ setItemChecked: vi.fn() }));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => state.data,
  getRepository: () => ({
    getProgress: () => ({
      currentMission: state.current,
      spoilerMode: "safe",
    }),
    checkedItemIds: () => state.checked,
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

async function thrownDigest(fn: () => unknown): Promise<string> {
  try {
    await fn();
  } catch (error) {
    return String((error as { digest?: string }).digest);
  }
  throw new Error("did not throw");
}

/** The header's `small` paragraphs: the eyebrow and the subtitle. */
const smalls = (markup: string) =>
  [...markup.matchAll(/<p class="[^"]*small[^"]*">([^<]*)<\/p>/g)].map(
    (m) => m[1],
  );
const headings = (markup: string) =>
  [...markup.matchAll(/<h2 class="[^"]*">([^<]*)<\/h2>/g)].map((m) => m[1]);

const NOTE =
  "Search looks through the checklist, the optional missions you&#x27;ve opened and the areas you&#x27;ve reached.";

// Early enough that few areas are reached, late enough that the Keys are.
const MISSION = "ambulance-chaser";

beforeEach(() => {
  state.current = MISSION;
  state.checked = new Set();
  state.data = real;
  vi.mocked(setItemChecked).mockClear();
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
    expect(markup.match(/type="checkbox"/g)).toHaveLength(rows.length);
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

  it("ticks a visible result through setItemChecked", async () => {
    const row = searchView(real, MISSION, new Set(), "key").groups[0].rows[0];
    const found: ReactElement<{ id: string; action: unknown }>[] = [];
    // SectionRows is a plain function component: expand it to reach its rows.
    const walk = (node: ReactNode): void => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!isValidElement(node)) return;
      const element = node as ReactElement<{
        children?: ReactNode;
        id: string;
        action: unknown;
      }>;
      if (element.type === ChecklistRow) found.push(element);
      else if (element.type === SectionRows) {
        walk((element.type as (props: unknown) => ReactNode)(element.props));
      } else walk(element.props.children);
    };
    walk(await run("key"));

    const result = found.find((el) => el.props.id === row.id);
    expect(result?.props.action).toBe(setItemChecked);
    const form = new FormData();
    form.set("id", row.id);
    form.set("checked", "true");
    await (result?.props.action as (f: FormData) => Promise<void>)(form);
    expect(setItemChecked).toHaveBeenCalledWith(form);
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
    { timeout: 120_000 },
    async () => {
      const chapterOf = new Map(real.missions.map((m) => [m.slug, m.chapter]));
      const chapterOrder = new Map(real.chapters.map((c) => [c.slug, c.order]));
      const checked = mixedChecked(real);
      const leaks: string[] = [];
      let renders = 0;
      let checkboxPages = 0;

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
      state.data = real;
      const withItem = await render(visibleItem?.title);
      state.data = missing;
      expect(await render(visibleItem?.title)).not.toBe(withItem);

      for (const mission of real.missions) {
        state.current = mission.slug;
        state.checked = checked;
        const ref = withoutHidden(real, mission.slug);
        const hiddenItems = real.items.filter(
          (i) => !isVisible(real, i, mission.slug),
        );
        const hiddenOptionals = real.optionalMissions.filter(
          (o) => !isTickable(real, o.slug, mission.slug),
        );
        const hiddenAreas = real.areas.filter(
          (a) => !isAreaVisible(real, a, mission.slug),
        );
        const later = real.missions.filter((m) => m.order > mission.order);
        const unreached = real.chapters.filter(
          (c) =>
            c.order >
            (chapterOrder.get(chapterOf.get(mission.slug) ?? "") ?? 0),
        );

        const banned: [string, string][] = [
          ...later.map((m): [string, string] => ["mission", m.title]),
          ...hiddenItems.map((i): [string, string] => ["item", i.title]),
          ...hiddenOptionals.map((o): [string, string] => [
            "optional",
            o.title,
          ]),
          ...hiddenAreas.flatMap((a) =>
            [a.name, ...(a.aliases ?? [])].map((n): [string, string] => [
              "area",
              n,
            ]),
          ),
          ...unreached.map((c): [string, string] => ["chapter", c.title]),
        ];

        // The text a page may carry at this mission, from the gates alone and
        // not from searchView: a banned string inside one of these is visible.
        const visibleText = [
          ...real.items
            .filter((i) => isVisible(real, i, mission.slug))
            .flatMap((i) => [i.title, i.how_to, i.location ?? ""]),
          ...real.optionalMissions
            .filter((o) => isTickable(real, o.slug, mission.slug))
            .map((o) => o.title),
          ...real.areas
            .filter((a) => isAreaVisible(real, a, mission.slug))
            .flatMap((a) => [a.name, ...(a.aliases ?? [])]),
          ...CATEGORIES,
          "Optional missions",
        ].filter((s) => s !== "");

        for (const query of new Set(leakQueries(real, mission.slug))) {
          state.data = real;
          const markup = await render(query);
          state.data = ref;
          const bare = await render(query);
          renders += 2;
          if (markup.includes('type="checkbox"')) checkboxPages++;
          if (markup !== bare) {
            leaks.push(`${mission.slug}: differs on "${query}"`);
          }
          // The echoed query is the one thing the page repeats from the visitor:
          // the input's value and the no-match sentence. Only those two spots
          // are cut, so a result row that names the query's own text still shows.
          // The page echoes the query cut at 100 characters, as searchView does.
          const echo = escaped([...query].slice(0, MAX_QUERY_LENGTH).join(""));
          const body = markup
            .replace(`value="${echo}"`, "")
            .replace(`matches “${echo}”.`, "");
          for (const [kind, text] of banned) {
            if (visibleText.some((s) => s.includes(text))) continue;
            if (body.includes(escaped(text))) {
              leaks.push(`${mission.slug}: ${kind} "${text}" for "${query}"`);
            }
          }
        }
      }
      expect(renders).toBeGreaterThan(10_000);
      // Some queries must reach result rows, or the comparison sees only the
      // no-match page.
      expect(checkboxPages).toBeGreaterThan(0);
      expect(leaks).toEqual([]);
    },
  );
});
