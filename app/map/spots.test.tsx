import { parse } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CuratedData } from "@/lib/curated";
import { isAreaVisible } from "@/lib/gates";
import { fixtureData, spotData } from "@/lib/test-fixtures/curated";
import { bannedAt, mixedChecked } from "@/lib/test-fixtures/hidden";
import { thrownDigest } from "@/lib/test-fixtures/next";

const spots = spotData();
const state = vi.hoisted(() => ({
  current: null as string | null,
  checked: new Set<string>(),
  data: null as unknown as CuratedData,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/app/actions", () => ({
  setItemChecked: vi.fn(),
  markMissionDone: vi.fn(),
}));
vi.mock("@/app/more/places/actions", () => ({ setPoiFound: vi.fn() }));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => state.data,
  getRepository: () => ({
    getProgress: () => ({ currentMission: state.current, spoilerMode: "safe" }),
    checkedItemIds: () => state.checked,
    poiVisits: () => new Set<string>(),
  }),
}));

const { default: AreaPage } = await import("./[area]/page");

const render = async (slug: string) =>
  renderToStaticMarkup(
    await AreaPage({ params: Promise.resolve({ area: slug }) }),
  );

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

/** The sheet's spot section for one set: its header link and the rows under it. */
const setSection = (markup: string, name: string) =>
  parse(markup).querySelector(`section[aria-label="${name}"]`);

beforeEach(() => {
  state.data = spots;
  state.current = "m4";
  state.checked = new Set();
});

describe("/map/[area] spot sections (ADR 0023)", () => {
  it("lists a set's visible spots under a header naming the set, linked to its page, with done/total", async () => {
    state.checked = new Set(["sp2-02"]);
    const markup = await render("r1");
    const section = setSection(markup, "Set sp2");
    expect(section).not.toBeNull();
    const link = section?.querySelector("h2 a");
    expect(link?.text).toBe("Set sp2");
    expect(link?.getAttribute("href")).toBe("/more/collections/sp2");
    expect(section?.querySelector("h2 + span")?.text).toBe("1/2");
    const rows = section
      ?.querySelectorAll("form")
      .map((f) => [
        f.querySelector('input[name="id"]')?.getAttribute("value"),
        f.querySelector('input[name="checked"]')?.getAttribute("value"),
      ]);
    expect(rows).toEqual([
      ["sp2-01", "true"],
      ["sp2-02", "false"],
    ]);
    expect(section?.text).toContain("On the roof of the closed bowling alley.");
  });

  it("puts the spot sections after Places, one per set in collectibles order", async () => {
    const markup = await render("r1");
    const places = markup.indexOf('aria-label="Places"');
    expect(places).toBeGreaterThan(-1);
    const sp1 = markup.indexOf('aria-label="Set sp1"');
    const sp2 = markup.indexOf('aria-label="Set sp2"');
    expect(places).toBeLessThan(sp1);
    expect(sp1).toBeLessThan(sp2);
  });

  it("tags a spot with its district on the region's sheet, and leaves the tag off on the district's own", async () => {
    state.current = "m6";
    const region = await render("r2");
    expect(setSection(region, "Set sp1")?.text).toContain("District One");
    const rows = setSection(region, "Set sp1")?.querySelectorAll("label");
    expect(rows?.map((l) => l.text.includes("District One"))).toEqual([
      false,
      true,
    ]);
    const district = await render("d1");
    expect(setSection(district, "Set sp1")?.text).not.toContain("District One");
    expect(setSection(district, "Set sp1")?.text).toContain(
      "Under the jetty, facing the open water.",
    );
  });

  it("leaves a set out where none of its spots is visible, with no count or hint of the rest", async () => {
    state.current = "m4";
    const markup = await render("r1");
    // sp1 lists four spots, two of them visible here; the sheet counts two.
    expect(
      setSection(markup, "Set sp1")?.querySelector("h2 + span")?.text,
    ).toBe("0/2");
    expect(markup).not.toContain("Set sp3");
    expect(markup).not.toMatch(/unlock|locked/i);
  });

  it("changes neither the sheet's to-do count nor its header", async () => {
    state.current = "m6";
    const without = fixtureData();
    for (const slug of ["r1", "r2", "d1"]) {
      state.data = spots;
      const withSpots = smalls(await render(slug));
      state.data = without;
      expect(smalls(await render(slug)), slug).toEqual(withSpots);
    }
  });

  it("names no hidden spot, set or area on any sheet, at every mission, whatever is ticked", async () => {
    state.checked = mixedChecked(spots);
    const leaks: string[] = [];
    for (const mission of spots.missions) {
      state.current = mission.slug;
      const banned = bannedAt(spots, mission.slug).filter(
        ([kind, text]) =>
          kind === "spot" || (kind === "set" && text.startsWith("Set ")),
      );
      for (const area of spots.areas) {
        if (!isAreaVisible(spots, area, mission.slug)) continue;
        const where = `${mission.slug}/${area.slug}`;
        let markup: string;
        try {
          markup = await render(area.slug);
        } catch (error) {
          // A district before its region is the same 404 as a hidden area.
          expect(String((error as { digest?: string }).digest), where).toMatch(
            /404/,
          );
          continue;
        }
        for (const [kind, text] of banned) {
          if (markup.includes(escaped(text)))
            leaks.push(`${where}: ${kind} ${text}`);
        }
        if (/unlock|locked/i.test(markup))
          leaks.push(`${where}: unlock/locked`);
      }
    }
    expect(leaks).toEqual([]);
  });

  it("gives a hidden area's sheet the same 404, spots or not", async () => {
    state.current = "m1";
    expect(await thrownDigest(() => render("r2"))).toMatch(/404/);
    expect(await thrownDigest(() => render("nowhere"))).toMatch(/404/);
  });
});
