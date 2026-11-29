import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { loadCurated } from "@/lib/curated-load";
import type { CuratedData } from "@/lib/curated";
import { isAreaVisible } from "@/lib/gates";
import { mapView, type MapCounty, type MapRegion } from "@/lib/map";
import { placedData } from "@/lib/test-fixtures/placed";
import { treeData } from "@/lib/test-fixtures/tree";
import { COUNTY_SLUGS, Schematic, SHAPE_SLUGS } from "./Schematic";

const real = loadCurated();
const placed = placedData();
const tree = treeData();
const none = new Set<string>();

const regionsOf = (data: CuratedData) =>
  data.areas.filter((a) => a.kind === "region");
const countiesOf = (data: CuratedData) =>
  data.areas.filter((a) => a.kind === "county");

const render = (regions: MapRegion[], counties: MapCounty[] = []) =>
  renderToStaticMarkup(<Schematic counties={counties} regions={regions} />);

/** Every region of `data` as reached, with a badge of `index`. */
const allReached = (data: CuratedData): MapRegion[] =>
  regionsOf(data).map((a, index) => ({
    reached: true,
    index,
    name: a.name,
    href: `/map/${a.slug}`,
    badge: index,
  }));

const allUnreached = (data: CuratedData): MapRegion[] =>
  regionsOf(data).map((_, index) => ({ reached: false, index }));

const allCounties = (data: CuratedData): MapCounty[] =>
  countiesOf(data).map((a) => ({ name: a.name, href: `/map/${a.slug}` }));

const count = (markup: string, needle: string) =>
  markup.split(needle).length - 1;

const hrefs = (markup: string) =>
  [...markup.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]);

describe("Schematic shapes", () => {
  it("has one region shape per region, in areas.yaml order", () => {
    expect(SHAPE_SLUGS).toEqual(regionsOf(real).map((a) => a.slug));
  });

  it("has one county label per county, in areas.yaml order", () => {
    expect(COUNTY_SLUGS).toEqual(countiesOf(real).map((a) => a.slug));
  });

  it("draws one link per reached region, in index order, to its sheet", () => {
    const markup = render(allReached(real));
    expect(hrefs(markup)).toEqual(regionsOf(real).map((a) => `/map/${a.slug}`));
    for (const area of regionsOf(real)) expect(markup).toContain(area.name);
  });

  it("makes the Keys chain a single link", () => {
    const markup = render(allReached(real));
    expect(count(markup, 'href="/map/leonida-keys"')).toBe(1);
  });

  it("labels a link with the name and the count, or the name alone at zero", () => {
    const markup = render(allReached(real));
    expect(markup).toContain('aria-label="Port Gellhorn, 3 to do"');
    expect(markup).toContain('aria-label="Vice City"');
    expect(markup).not.toContain("Vice City, 0 to do");
  });

  it("draws a badge only for a region with something to do", () => {
    const regions = allReached(real);
    expect(count(render(regions), "<circle")).toBe(regions.length - 1);
    const zeroed = regions.map((r) => ({ ...r, badge: 0 }) as MapRegion);
    expect(count(render(zeroed), "<circle")).toBe(0);
  });
});

describe("Schematic county labels", () => {
  const counties = allCounties(real);
  const markup = render(allReached(real), counties);

  it("links each reached county, after the regions, to its sheet", () => {
    expect(hrefs(markup)).toEqual([
      ...regionsOf(real).map((a) => `/map/${a.slug}`),
      ...countiesOf(real).map((a) => `/map/${a.slug}`),
    ]);
  });

  it("writes the county name without the word County, and announces it whole", () => {
    for (const county of counties) {
      expect(markup).toContain(`aria-label="${county.name}"`);
      expect(markup).toContain(`>${county.name.replace(" County", "")}</text>`);
    }
    expect(markup).not.toMatch(/>[^<]*County<\/text>/);
  });

  it("gives a county no badge", () => {
    expect(count(markup, "<circle")).toBe(regionsOf(real).length - 1);
  });

  // An unreached county is one missing from `counties` (the view model leaves
  // it out), so each real slug is dropped in turn.
  it.each(COUNTY_SLUGS)(
    "says nothing of %s when it is unreached, but still draws its border",
    (slug) => {
      const county = countiesOf(real).find((a) => a.slug === slug);
      if (!county) throw new Error(`no county ${slug}`);
      const without = render(
        allReached(real),
        counties.filter((c) => c.href !== `/map/${slug}`),
      );
      for (const text of [
        county.name,
        county.name.replace(" County", ""),
        slug,
        `/map/${slug}`,
      ]) {
        expect(without, text).not.toContain(text);
      }
      expect(without).not.toMatch(new RegExp(`aria-label="${county.name}`));
      expect(hrefs(without)).toHaveLength(
        regionsOf(real).length + counties.length - 1,
      );
      expect(count(without, "border"), "borders").toBe(counties.length);
    },
  );

  it("keeps a 44px tap target on every county label", () => {
    // 270 viewBox units span 335px at 375px, so 44px is at least 35.5 units.
    const links = markup.match(/<a [^>]*href="\/map\/[a-z-]+-county".*?<\/a>/g);
    expect(links).toHaveLength(counties.length);
    for (const link of links ?? []) {
      const rect = /<rect [^>]*>/.exec(link)?.[0] ?? "";
      const [w, h] = ["width", "height"].map((k) =>
        Number(new RegExp(`${k}="([\\d.]+)"`).exec(rect)?.[1]),
      );
      expect(w, link).toBeGreaterThanOrEqual(36);
      expect(h, link).toBeGreaterThanOrEqual(36);
    }
  });
});

describe("Schematic hides what is not reached", () => {
  const markup = render(allUnreached(real));

  it("draws every region but no link, text or label", () => {
    expect(count(markup, "<a")).toBe(0);
    expect(count(markup, "<text")).toBe(0);
    expect(count(markup, "<circle")).toBe(0);
    expect(count(markup, "<title")).toBe(0);
  });

  it("marks each unreached region shape aria-hidden", () => {
    const shapes = markup.match(/<path [^>]*unreached[^>]*>/g) ?? [];
    expect(shapes).toHaveLength(regionsOf(real).length);
    for (const shape of shapes) expect(shape).toContain('aria-hidden="true"');
  });

  it("carries no area name or slug", () => {
    for (const area of [...regionsOf(real), ...countiesOf(real)]) {
      expect(markup).not.toContain(area.name);
      expect(markup).not.toContain(area.slug);
    }
  });
});

describe("Schematic on the fixtures with later areas", () => {
  it.each([
    ["the placed fixture", placed],
    ["the tree fixture", tree],
  ])("names no later area at any mission on %s", (_, data) => {
    for (const mission of data.missions) {
      const view = mapView(data, mission.slug, none);
      const markup = render(view.regions, view.counties);
      expect(count(markup, "unreached"), mission.slug).toBe(
        view.regions.filter((r) => !r.reached).length,
      );
      for (const area of data.areas) {
        if (isAreaVisible(data, area, mission.slug)) continue;
        for (const text of [area.name, area.slug, ...(area.aliases ?? [])]) {
          expect(markup, `${mission.slug}: ${text}`).not.toContain(text);
        }
      }
    }
  });
});
