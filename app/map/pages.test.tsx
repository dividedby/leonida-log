import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CuratedData } from "@/lib/curated";
import { loadCurated } from "@/lib/curated-load";
import { isAreaVisible, nextGate } from "@/lib/gates";
import { placedData } from "@/lib/test-fixtures/placed";
import { treeData } from "@/lib/test-fixtures/tree";

const state = vi.hoisted(() => ({
  current: null as string | null,
  checked: new Set<string>(),
  data: null as unknown as CuratedData,
}));
const placed = placedData();
const tree = treeData();
const real = loadCurated();
// The first tests run on the placed fixture; later ones switch `state.data`.
const data = placed;

vi.mock("server-only", () => ({}));
vi.mock("@/app/actions", () => ({
  setItemChecked: vi.fn(),
  markMissionDone: vi.fn(),
}));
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

const { default: MapPage } = await import("./page");
const { default: AreaPage } = await import("./[area]/page");

const renderMap = () => renderToStaticMarkup(MapPage());
const renderArea = async (slug: string) =>
  renderToStaticMarkup(
    await AreaPage({ params: Promise.resolve({ area: slug }) }),
  );

/** The digest Next puts on the error `notFound()` or `redirect()` throws. */
async function thrownDigest(run: () => unknown): Promise<string> {
  try {
    await run();
  } catch (error) {
    return String((error as { digest?: string }).digest);
  }
  throw new Error("did not throw");
}

beforeEach(() => {
  state.current = "m1";
  state.checked = new Set();
  state.data = placed;
});

describe("/map", () => {
  it("sends a visitor with no story position to onboarding", async () => {
    state.current = null;
    expect(await thrownDigest(renderMap)).toMatch(
      /^NEXT_REDIRECT;.*\/onboarding/,
    );
  });

  it("shows the five-tab bar with Map current", () => {
    const markup = renderMap();
    const nav = /<nav .*?<\/nav>/.exec(markup)?.[0] ?? "";
    expect(nav.match(/<a /g)).toHaveLength(5);
    expect(nav).toMatch(
      /aria-current="page"[^>]*>(<svg.*?<\/svg>)?<span[^>]*>Map</,
    );
  });

  it.each([
    ["the placed fixture", placed],
    ["the tree fixture", tree],
    ["the real data", real],
  ])(
    "names no later area on %s, at every mission",
    { timeout: 60_000 },
    (_, curated) => {
      state.data = curated;
      for (const mission of curated.missions) {
        state.current = mission.slug;
        const markup = renderMap();
        for (const area of curated.areas) {
          if (isAreaVisible(curated, area, mission.slug)) continue;
          for (const text of [area.name, ...(area.aliases ?? [])]) {
            expect(markup, `${mission.slug}: ${text}`).not.toContain(text);
          }
          expect(markup).not.toContain(`/map/${area.slug}`);
        }
      }
    },
  );

  it("links every reached county and region on the real data", () => {
    state.data = real;
    state.current = real.missions[0].slug;
    const markup = renderMap();
    for (const area of real.areas) {
      if (area.kind === "district") continue;
      expect(markup).toContain(`href="/map/${area.slug}"`);
    }
    expect(markup).toContain("Tap an area, or search");
  });

  it("puts the search field under the header, above the schematic", () => {
    const markup = renderMap();
    const field = markup.indexOf('role="search"');
    expect(field).toBeGreaterThan(markup.indexOf("</header>"));
    expect(field).toBeLessThan(markup.indexOf('href="/map/'));
    const form = /<form[^>]*role="search"[^>]*>/.exec(markup)?.[0] ?? "";
    expect(form).toContain('action="/search"');
    expect(form).toContain('method="get"');
    expect(markup).toContain('name="q"');
  });

  it("names no later mission and shows no locked count, at every mission", () => {
    for (const mission of data.missions) {
      state.current = mission.slug;
      const markup = renderMap();
      const gate = nextGate(data, mission.slug);
      for (const later of data.missions) {
        if (later.order <= mission.order || later.slug === gate?.mission) {
          continue;
        }
        expect(markup, `${mission.slug}: ${later.title}`).not.toContain(
          later.title,
        );
      }
      expect(markup).not.toMatch(/unlock|locked/i);
    }
  });
});

describe("/map/[area]", () => {
  it("shows a reached region's own rows without an area tag on them", async () => {
    state.current = "m1";
    const markup = await renderArea("r1");
    expect(markup).toContain("Region One");
    expect(markup).toContain("Item a");
    expect(markup).not.toContain('aria-hidden="true">·<');
    expect(markup).toContain('href="/map"');
  });

  it("tags rows that sit in another area", async () => {
    state.current = "m7";
    const markup = await renderArea("r2");
    // r2's sheet holds d (in r2) and e (in its district d1).
    expect(markup).toContain("Item d");
    expect(markup).toContain("Item e");
    expect(markup).toContain("District One");
    // The sheet's own area is the header only: no tag on its own rows.
    expect(markup.split("Region Two")).toHaveLength(2);
  });

  it("answers a hidden area and an unknown slug with the same 404", async () => {
    state.current = "m1";
    const hidden = await thrownDigest(() => renderArea("r2"));
    const unknown = await thrownDigest(() => renderArea("not-a-region"));
    expect(hidden).toMatch(/404/);
    expect(hidden).toBe(unknown);
  });

  it("sends a visitor with no story position to onboarding", async () => {
    state.current = null;
    expect(await thrownDigest(() => renderArea("r1"))).toMatch(
      /^NEXT_REDIRECT;.*\/onboarding/,
    );
  });
});

/** The eyebrow and subtitle: the header's `small` paragraphs. */
const smalls = (markup: string) =>
  [...markup.matchAll(/<p class="[^"]*small[^"]*">([^<]*)<\/p>/g)].map(
    (m) => m[1],
  );
/** The NavRows: area links (not the back link) with their aria-label. */
const navLinks = (markup: string) =>
  [...markup.matchAll(/<a [^>]*>/g)]
    .map(([tag]) => [
      /href="(\/map\/[^"]+)"/.exec(tag)?.[1],
      /aria-label="([^"]+)"/.exec(tag)?.[1],
    ])
    .filter(([href, label]) => href && label);
const groups = (markup: string) =>
  [...markup.matchAll(/<h2 class="[^"]*">([^<]*)<\/h2>/g)].map((m) => m[1]);

describe("/map/[area] on the tree fixture", () => {
  beforeEach(() => {
    state.data = tree;
  });

  it("renders a county with its regions, rows and towns", async () => {
    state.current = "m3";
    const markup = await renderArea("c1");
    expect(smalls(markup)).toEqual(["Map", "Regions and towns"]);
    expect(markup).toContain("County One");
    expect(markup).toContain("Back to map");
    // Region One (reached) and Town Three (m3), each with its count.
    expect(navLinks(markup)).toEqual([
      ["/map/r1", "Region One, 3 to do"],
      ["/map/d3", "Town Three, 1 to do"],
    ]);
    expect(groups(markup)).toEqual(
      expect.arrayContaining(["Regions", "Towns"]),
    );
    expect(markup).toContain("Item f");
    expect(markup).toContain("Item h");
    expect(markup).not.toContain("Region Two");
  });

  it("orders a county's groups: regions, then rows, then towns", async () => {
    state.current = "m3";
    const markup = await renderArea("c1");
    const at = (text: string) => markup.indexOf(text);
    expect(at(">Regions<")).toBeLessThan(at("Item f"));
    expect(at("Item f")).toBeLessThan(at(">Towns<"));
  });

  it("leaves out a county's empty Towns group", async () => {
    state.current = "m1";
    const markup = await renderArea("c1");
    expect(groups(markup)).not.toContain("Towns");
    expect(markup).not.toContain("Town Three");
  });

  it("renders a region with its county in the eyebrow and its districts as rows", async () => {
    state.current = "m6";
    const markup = await renderArea("r2");
    expect(smalls(markup)[0]).toBe("Map · County One");
    expect(smalls(markup)[1]).toMatch(/to do here$/);
    // District One has nothing to do yet, so its row carries no count.
    expect(navLinks(markup)).toEqual([["/map/d1", "District One"]]);
    expect(groups(markup)).toContain("Districts");
    expect(markup).toContain('href="/map"');
  });

  it("shows a district row's count on its region's sheet", async () => {
    state.current = "m1";
    expect(navLinks(await renderArea("r1"))).toContainEqual([
      "/map/d2",
      "District Two, 1 to do",
    ]);
  });

  it("lists only reached districts on a region sheet", async () => {
    state.current = "m5";
    const markup = await renderArea("r2");
    expect(markup).not.toContain("District One");
    expect(markup).not.toContain("/map/d1");
    expect(groups(markup)).not.toContain("Districts");
  });

  it("renders a district with its region in the eyebrow and a back link to it", async () => {
    state.current = "m1";
    const markup = await renderArea("d2");
    expect(smalls(markup)).toEqual(["Map · Region One", "1 to do here"]);
    expect(markup).toContain("District Two");
    expect(markup).toContain("Item g");
    expect(markup).toContain('href="/map/r1"');
    expect(markup).toContain("Back to Region One");
    // The sheet's own rows carry no area tag.
    expect(markup).not.toContain('aria-hidden="true">·<');
  });

  it("sends a town's back link to its county", async () => {
    state.current = "m3";
    const markup = await renderArea("d3");
    expect(smalls(markup)[0]).toBe("Map · County One");
    expect(markup).toContain('href="/map/c1"');
    expect(markup).toContain("Back to County One");
  });

  it("shows no count on a row with nothing left", async () => {
    state.current = "m3";
    state.checked = new Set(["h"]);
    const markup = await renderArea("c1");
    expect(navLinks(markup)).toContainEqual(["/map/d3", "Town Three"]);
  });

  it.each([
    ["a hidden county", "c2"],
    ["a hidden region", "r2"],
    ["a hidden region of a hidden county", "r3"],
    ["a hidden district", "d1"],
    ["a hidden town", "d3"],
  ])("answers %s with the same 404 as an unknown slug", async (_, slug) => {
    state.current = "m1";
    const hidden = await thrownDigest(() => renderArea(slug));
    const unknown = await thrownDigest(() => renderArea("not-an-area"));
    expect(hidden).toMatch(/404/);
    expect(hidden).toBe(unknown);
  });
});

describe("/map/[area] draws the Vice City district map", () => {
  beforeEach(() => {
    state.data = real;
    state.current = real.missions[0].slug;
  });

  it("puts the map above the Districts group on Vice City's sheet", async () => {
    const markup = await renderArea("vice-city");
    const at = (text: string) => markup.indexOf(text);
    expect(at('aria-label="Map of Vice City"')).toBeGreaterThan(-1);
    expect(at('aria-label="Map of Vice City"')).toBeLessThan(at(">Districts<"));
    for (const district of real.areas.filter((a) => a.parent === "vice-city")) {
      expect(markup).toContain(`href="/map/${district.slug}"`);
    }
  });

  it("draws no map on a region without a drawing, nor on a county or district", async () => {
    for (const slug of ["port-gellhorn", "vice-dale-county", "stockyard"]) {
      expect(await renderArea(slug), slug).not.toContain("Map of ");
    }
  });
});

describe("/map/[area] names nothing past the current mission", () => {
  it.each([
    ["the placed fixture", placed],
    ["the tree fixture", tree],
    ["the real data", real],
  ])("on %s, at every mission", { timeout: 120_000 }, async (_, curated) => {
    state.data = curated;
    const leaks: string[] = [];
    for (const mission of curated.missions) {
      state.current = mission.slug;
      const gate = nextGate(curated, mission.slug);
      // What no page may name is the same for every page at this mission.
      const banned = [
        ...curated.areas
          .filter((hidden) => !isAreaVisible(curated, hidden, mission.slug))
          .flatMap((hidden) => [
            hidden.name,
            ...(hidden.aliases ?? []),
            `/map/${hidden.slug}`,
          ]),
        ...curated.missions
          .filter(
            (later) =>
              later.order > mission.order && later.slug !== gate?.mission,
          )
          .map((later) => later.title),
      ];
      for (const area of curated.areas) {
        if (!isAreaVisible(curated, area, mission.slug)) continue;
        const markup = await renderArea(area.slug);
        const where = `${mission.slug}/${area.slug}`;
        for (const text of banned) {
          if (markup.includes(text)) leaks.push(`${where}: ${text}`);
        }
        if (/unlock|locked/i.test(markup))
          leaks.push(`${where}: unlock/locked`);
      }
    }
    expect(leaks).toEqual([]);
  });

  it("has hidden areas to leak on the tree fixture", () => {
    // The sweep proves nothing if every area is visible from the start.
    const first = tree.missions[0].slug;
    expect(
      tree.areas.filter((a) => !isAreaVisible(tree, a, first)).length,
    ).toBeGreaterThan(3);
  });
});
