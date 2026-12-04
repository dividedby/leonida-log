import { parse } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CuratedData } from "@/lib/curated";
import { loadCurated } from "@/lib/curated-load";
import { isAreaVisible, isPoiVisible, nextGate } from "@/lib/gates";
import { AREA_SHEET_LOCK_WORDS } from "@/lib/map-text";
import { thrownDigest } from "@/lib/test-fixtures/next";
import { placedData } from "@/lib/test-fixtures/placed";
import { treeData } from "@/lib/test-fixtures/tree";

const state = vi.hoisted(() => ({
  current: null as string | null,
  checked: new Set<string>(),
  visits: new Set<string>(),
  spoilerMode: "safe" as "safe" | "open",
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
  }),
}));

const { default: MapPage } = await import("./page");
const { default: AreaPage } = await import("./[area]/page");

const renderMap = () => renderToStaticMarkup(MapPage());
const renderArea = async (slug: string) =>
  renderToStaticMarkup(
    await AreaPage({ params: Promise.resolve({ area: slug }) }),
  );

beforeEach(() => {
  state.current = "m1";
  state.checked = new Set();
  state.visits = new Set();
  state.spoilerMode = "safe";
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
      expect(markup).not.toMatch(AREA_SHEET_LOCK_WORDS);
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

/** The markup of the sheet's Places section, or "" without one. */
const placesSection = (markup: string) => {
  const start = markup.indexOf('aria-label="Places"');
  return start === -1
    ? ""
    : markup.slice(start, markup.indexOf("</section>", start));
};

describe("/map/[area] Places section", () => {
  const at = (markup: string, text: string) => {
    const index = markup.indexOf(text);
    expect(index, text).toBeGreaterThan(-1);
    return index;
  };

  it("lists the sheet's POIs after its checklist rows, headed by found over all visible", async () => {
    state.current = "m7";
    state.visits = new Set(["vp1", "sh2", "orphan"]);
    const markup = await renderArea("r2");
    const places = placesSection(markup);
    expect(places).toContain("Places");
    expect(parse(places).querySelector("h2 + span")?.text ?? "").toBe("1/5");
    expect(at(markup, "Item e")).toBeLessThan(
      at(markup, 'aria-label="Places"'),
    );
    // service kinds first, then discovery kinds, each in file order
    const order = [
      "Place p2",
      "Place sh2",
      "Place sv1",
      "Tap to reveal",
      "Place vp1",
    ].map((text) => at(places, text));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("reads each row's kind first and then its detail", async () => {
    state.current = "m7";
    const text = parse(placesSection(await renderArea("r2"))).text;
    for (const line of [
      "Training · Strength, Cardio · $200",
      "Shop · Weapons · $50",
      "Service",
      "Viewpoint",
    ]) {
      expect(text, line).toContain(line);
    }
  });

  it("tags a district's POI on its region's sheet and no POI of the sheet's own area", async () => {
    state.current = "m7";
    const places = parse(placesSection(await renderArea("r2")));
    expect(places.text).toContain("District One");
    expect(places.text).not.toContain("Region Two");
    // on the district's own sheet its tag goes too
    expect(placesSection(await renderArea("d1"))).not.toContain("District One");
  });

  it("closes an unfound egg's bar, names its checkbox Easter egg and opens it to the name", async () => {
    state.current = "m7";
    const root = parse(await renderArea("r2"));
    const form = root
      .querySelectorAll("form")
      .find((f) => f.querySelector("details"));
    expect(form?.querySelector("details")?.hasAttribute("open")).toBe(false);
    expect(form?.querySelector("summary")?.text).toContain("Tap to reveal");
    expect(
      form?.querySelector('input[type="checkbox"]')?.getAttribute("aria-label"),
    ).toBe("Easter egg");
    expect(form?.querySelector("details")?.text).toContain("Place ee1");
    expect(form?.querySelector("summary")?.text).not.toContain("Place ee1");
  });

  it("shows a found egg by name with no bar", async () => {
    state.current = "m7";
    state.visits = new Set(["ee1"]);
    const places = placesSection(await renderArea("r2"));
    expect(places).not.toContain("<details");
    expect(places).toContain("Place ee1");
    expect(places).toContain("Easter egg");
  });

  it("posts the POI's id and the target state from the found checkbox", async () => {
    state.current = "m7";
    state.visits = new Set(["vp1"]);
    const forms = parse(placesSection(await renderArea("r2"))).querySelectorAll(
      "form",
    );
    // discovery rows only: the egg and the viewpoint
    expect(forms).toHaveLength(2);
    const fields = (id: string) => {
      const form = forms.find(
        (f) =>
          f.querySelector('input[name="id"]')?.getAttribute("value") === id,
      )!;
      return [
        form.querySelector('input[name="id"]')?.getAttribute("value"),
        form.querySelector('input[name="checked"]')?.getAttribute("value"),
        form.querySelector('input[type="checkbox"]')?.hasAttribute("checked"),
      ];
    };
    // a found POI posts false next, an unfound one true
    expect(fields("vp1")).toEqual(["vp1", "false", true]);
    expect(fields("ee1")).toEqual(["ee1", "true", false]);
  });

  it("puts a county's Places before its Towns", async () => {
    const data = structuredClone(tree);
    const lm = data.pois.find((p) => p.id === "lm1")!;
    data.pois.push(
      { ...lm, id: "cp1", name: "Place cp1", area: "c1" },
      { ...lm, id: "tp1", name: "Place tp1", area: "d3" },
    );
    state.data = data;
    state.current = "m3";
    const markup = await renderArea("c1");
    expect(at(markup, "Item f")).toBeLessThan(
      at(markup, 'aria-label="Places"'),
    );
    expect(at(markup, 'aria-label="Places"')).toBeLessThan(
      at(markup, ">Towns<"),
    );
    // the town's POI keeps its tag on the county sheet, the county's own has none
    const places = parse(placesSection(markup)).text;
    expect(places).toContain("Place tp1");
    expect(places).toContain("Town Three");
    expect(places).not.toContain("County One");
    // not in the regions: r1's POIs stay on r1's sheet
    expect(places).not.toContain("Place lm1");
  });

  it("leaves the section out where no POI is visible", async () => {
    state.data = tree;
    state.current = "m3";
    expect(await renderArea("c1")).not.toContain('aria-label="Places"');
    state.data = placed;
    state.current = "m6";
    // d1 is reached with its viewpoint; r1 shows from m1
    expect(await renderArea("d1")).toContain('aria-label="Places"');
  });

  it("changes neither the sheet's to-do count nor its region badges", async () => {
    state.current = "m7";
    const withPlaces = smalls(await renderArea("r2"));
    state.data = { ...placed, pois: [] };
    expect(smalls(await renderArea("r2"))).toEqual(withPlaces);
  });

  it("names no locked count, LockedRow or unlock text", async () => {
    state.current = "m2";
    const markup = await renderArea("r1");
    expect(placesSection(markup)).not.toBe("");
    expect(markup).not.toMatch(AREA_SHEET_LOCK_WORDS);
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

/**
 * What no sheet may carry at `mission` about a POI the gates hide: its name,
 * its description and its id as a form field. Text a visible POI or area also
 * carries is no leak.
 */
function hiddenPoiTexts(curated: CuratedData, mission: string): string[] {
  const hidden = curated.pois.filter((p) => !isPoiVisible(curated, p, mission));
  const allowed = [
    ...curated.pois
      .filter((p) => isPoiVisible(curated, p, mission))
      .flatMap((p) => [
        p.name,
        p.description ?? "",
        p.fee ?? "",
        ...(p.stats ?? []),
      ]),
    ...curated.areas
      .filter((a) => isAreaVisible(curated, a, mission))
      .map((a) => a.name),
  ];
  return hidden.flatMap((p) => [
    ...[p.name, p.description ?? ""].filter(
      (t) => t !== "" && !allowed.some((a) => a.includes(t)),
    ),
    `value="${p.id}"`,
  ]);
}

describe("/map/[area] names nothing past the current mission", () => {
  it.each([
    ["the placed fixture", placed],
    ["the tree fixture", tree],
    ["the real data", real],
  ])("on %s, at every mission", { timeout: 120_000 }, async (_, curated) => {
    state.data = curated;
    // Each sheet twice: a found POI shows its name and detail, an unfound
    // easter egg its spoiler bar. Found marks every POI, hidden and service
    // ones too, and an orphan.
    const visitStates = {
      found: new Set([...curated.pois.map((p) => p.id), "orphan-poi"]),
      unfound: new Set<string>(),
    };
    const leaks: string[] = [];
    for (const mission of curated.missions) {
      state.current = mission.slug;
      const gate = nextGate(curated, mission.slug);
      // What no page may name is the same for every page at this mission.
      const banned = [
        ...hiddenPoiTexts(curated, mission.slug),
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
        for (const [visited, visits] of Object.entries(visitStates)) {
          state.visits = visits;
          const markup = await renderArea(area.slug);
          const where = `${mission.slug}/${area.slug} (${visited})`;
          for (const text of banned) {
            if (markup.includes(text)) leaks.push(`${where}: ${text}`);
          }
          if (AREA_SHEET_LOCK_WORDS.test(markup))
            leaks.push(`${where}: unlock/locked`);
        }
      }
    }
    expect(leaks).toEqual([]);
  });

  it.each([
    ["the placed fixture", placed],
    ["the tree fixture", tree],
    ["the real data", real],
  ])(
    "has hidden POIs to leak on %s, and the check sees one",
    async (_, curated) => {
      // The sweep proves nothing if no POI is hidden where a sheet shows others.
      const first = curated.missions[0].slug;
      const last = curated.missions[curated.missions.length - 1].slug;
      expect(hiddenPoiTexts(curated, first).length).toBeGreaterThan(0);
      // Canary: a sheet at the last mission, held to the first mission's bans,
      // must trip the check, or the sweep's check is blind.
      state.data = curated;
      state.current = last;
      state.visits = new Set();
      let tripped = false;
      for (const area of curated.areas) {
        const markup = await renderArea(area.slug);
        tripped ||= hiddenPoiTexts(curated, first).some((t) =>
          markup.includes(t),
        );
      }
      expect(tripped).toBe(true);
    },
  );

  it("has hidden areas to leak on the tree fixture", () => {
    // The sweep proves nothing if every area is visible from the start.
    const first = tree.missions[0].slug;
    expect(
      tree.areas.filter((a) => !isAreaVisible(tree, a, first)).length,
    ).toBeGreaterThan(3);
  });
});
