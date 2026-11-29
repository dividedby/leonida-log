import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { loadCurated } from "@/lib/curated-load";
import type { CuratedData } from "@/lib/curated";
import { isAreaVisible } from "@/lib/gates";
import { areaSheet, DISTRICT_MAP_REGIONS, type DistrictShape } from "@/lib/map";
import { treeData } from "@/lib/test-fixtures/tree";
import {
  DISTRICT_MAP_REGION,
  DISTRICT_SHAPE_SLUGS,
  DistrictMap,
} from "./DistrictMap";

const real = loadCurated();
const tree = treeData();

const districtsOf = (data: CuratedData, region: string) =>
  data.areas.filter((a) => a.kind === "district" && a.parent === region);

const render = (shapes: DistrictShape[], name = "Vice City") =>
  renderToStaticMarkup(<DistrictMap name={name} shapes={shapes} />);

const reachedAll = (data: CuratedData, region: string): DistrictShape[] =>
  districtsOf(data, region).map((a, index) => ({
    reached: true,
    index,
    name: a.name,
    href: `/map/${a.slug}`,
    badge: index,
  }));

const count = (markup: string, needle: string) =>
  markup.split(needle).length - 1;

describe("DistrictMap shapes", () => {
  it("draws Vice City's districts in areas.yaml file order", () => {
    // The file order differs from the order of the design reference's drawing.
    expect(DISTRICT_SHAPE_SLUGS).toEqual([
      "bayside",
      "la-perle",
      "salton",
      "stockyard",
      "rockridge",
      "little-cuba",
      "downtown-vice-city",
      "vice-beach",
    ]);
    expect(DISTRICT_SHAPE_SLUGS).toEqual(
      districtsOf(real, DISTRICT_MAP_REGION).map((a) => a.slug),
    );
  });

  it("is drawn for exactly the regions the view model builds a map for", () => {
    expect(DISTRICT_MAP_REGIONS).toEqual([DISTRICT_MAP_REGION]);
  });

  it("links each shape's own district, whatever the drawing order", () => {
    const markup = render(reachedAll(real, DISTRICT_MAP_REGION));
    const hrefs = [...markup.matchAll(/<a [^>]*href="([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(hrefs).toEqual(DISTRICT_SHAPE_SLUGS.map((s) => `/map/${s}`));
  });
});

describe("DistrictMap reached districts", () => {
  const markup = render(reachedAll(real, DISTRICT_MAP_REGION));

  it("is a group named for the region", () => {
    expect(markup).toMatch(/<svg [^>]*role="group"/);
    expect(markup).toContain('aria-label="Map of Vice City"');
  });

  it("announces a district with its name and count, or the name alone at zero", () => {
    expect(markup).toContain('aria-label="La Perle, 1 to do"');
    expect(markup).toContain('aria-label="Bayside"');
    expect(markup).not.toContain("Bayside, 0 to do");
    // Seven badges: Bayside's count is zero.
    expect(count(markup, "<circle")).toBe(7);
  });

  it("writes Downtown Vice City in full, on two lines", () => {
    expect(markup).toContain('aria-label="Downtown Vice City, 6 to do"');
    const text = /<text [^>]*>(?:<tspan[^>]*>[^<]*<\/tspan>)+<\/text>/g;
    const lines = (markup.match(text) ?? [])
      .filter((t) => t.includes("Downtown"))
      .flatMap((t) =>
        [...t.matchAll(/<tspan[^>]*>([^<]*)</g)].map((m) => m[1]),
      );
    expect(lines).toEqual(["Downtown", "Vice City"]);
  });

  it("keeps a 44px tap target on the narrow Vice Beach strip", () => {
    // 244 viewBox units span 335px at 375px, so 44px is at least 32 units.
    const link = /<a [^>]*href="\/map\/vice-beach".*?<\/a>/.exec(markup)?.[0];
    const rect = /<rect [^>]*>/.exec(link ?? "")?.[0] ?? "";
    expect(Number(/width="([\d.]+)"/.exec(rect)?.[1])).toBeGreaterThanOrEqual(
      32,
    );
  });
});

describe("DistrictMap hides what is not reached", () => {
  const shapes = reachedAll(real, DISTRICT_MAP_REGION).map(
    (s, index): DistrictShape => (index === 5 ? { reached: false, index } : s),
  );
  const markup = render(shapes);

  it("draws an unreached district as a bare aria-hidden shape", () => {
    expect(count(markup, "<a ")).toBe(7);
    const bare = markup.match(/<path [^>]*unreached[^>]*>/g) ?? [];
    expect(bare).toHaveLength(1);
    expect(bare[0]).toContain('aria-hidden="true"');
  });

  it("carries no name, slug or count for it", () => {
    expect(markup).not.toContain("Little Cuba");
    expect(markup).not.toContain("little-cuba");
    expect(markup).not.toContain("Little");
  });
});

describe("DistrictMap on the tree fixture", () => {
  it("names no later district at any mission", () => {
    for (const mission of tree.missions) {
      for (const region of ["r1", "r2"]) {
        const sheet = areaSheet(tree, mission.slug, new Set(), region, [
          region,
        ]);
        if (sheet?.kind !== "region" || !sheet.districtMap) continue;
        const markup = render(sheet.districtMap, sheet.header.name);
        for (const area of tree.areas) {
          if (isAreaVisible(tree, area, mission.slug)) continue;
          for (const text of [area.name, area.slug]) {
            expect(markup, `${mission.slug}/${region}: ${text}`).not.toContain(
              text,
            );
          }
        }
      }
    }
  });
});
