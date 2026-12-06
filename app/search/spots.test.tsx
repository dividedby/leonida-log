import { renderToStaticMarkup } from "react-dom/server";
import { parse } from "node-html-parser";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CuratedData } from "@/lib/curated";
import { MAX_QUERY_LENGTH } from "@/lib/search";
import { spotData } from "@/lib/test-fixtures/curated";
import {
  bannedAt,
  leakQueries,
  mixedChecked,
  visibleTextAt,
  withoutHidden,
} from "@/lib/test-fixtures/hidden";

const spots = spotData();
const state = vi.hoisted(() => ({
  current: null as string | null,
  checked: new Set<string>(),
  data: null as unknown as CuratedData,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/server", () => ({ after: (task: () => void) => task() }));
vi.mock("@/app/actions", () => ({ setItemChecked: vi.fn() }));
vi.mock("@/app/more/places/actions", () => ({ setPoiFound: vi.fn() }));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => state.data,
  getRepository: () => ({
    getProgress: () => ({ currentMission: state.current, spoilerMode: "safe" }),
    checkedItemIds: () => state.checked,
    poiVisits: () => new Set<string>(),
    recordSearchMiss: () => {},
  }),
}));

const { default: Search } = await import("./page");

const render = async (q: string) =>
  renderToStaticMarkup(await Search({ searchParams: Promise.resolve({ q }) }));

const escaped = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;");

beforeEach(() => {
  state.data = spots;
  state.current = "m6";
  state.checked = new Set();
});

describe("/search spot results (ADR 0023)", () => {
  it("groups matching spots by set under a header linking to the set, with done/total over the matches", async () => {
    state.checked = new Set(["sp1-01"]);
    const root = parse(await render("set sp1"));
    const section = root.querySelector('section[aria-label="Set sp1"]');
    expect(section).not.toBeNull();
    const link = section?.querySelector("h2 a");
    expect(link?.text).toBe("Set sp1");
    expect(link?.getAttribute("href")).toBe("/more/collections/sp1");
    expect(section?.querySelector("h2 + span")?.text).toBe("1/4");
    expect(
      section
        ?.querySelectorAll('input[name="id"]')
        .map((i) => i.getAttribute("value")),
    ).toEqual(["sp1-01", "sp1-02", "sp1-03", "sp1-04"]);
    // Search results have no heading for the area, so each row names its own.
    expect(section?.text).toContain("Region One");
    expect(section?.text).toContain("District One");
  });

  it("counts spots in the header", async () => {
    const markup = await render("cannery");
    expect(markup).toContain(">1 match<");
    expect(await render("set sp")).toContain(">8 matches<");
  });

  it("puts the spot sections after Places and before the checklist's categories", async () => {
    // "e" reaches places, spots and items.
    const markup = await render("e");
    const places = markup.indexOf('aria-label="Places"');
    const sp1 = markup.indexOf('aria-label="Set sp1"');
    const items = markup.indexOf('aria-label="General"');
    expect(places).toBeGreaterThan(-1);
    expect(items).toBeGreaterThan(-1);
    expect(places).toBeLessThan(sp1);
    expect(sp1).toBeLessThan(items);
  });

  it("says so when search covers collectible spots, on a page with no match", async () => {
    const markup = await render("zzzz qqqq");
    expect(markup).toContain("collectible spots");
  });

  it("finds a spot only once it shows, and matches nothing for a hidden one however it is ticked", async () => {
    state.checked = mixedChecked(spots);
    state.current = "m3";
    for (const q of ["reef shelf", "set sp3", "quarry gate", "jetty"]) {
      const markup = await render(q);
      expect(markup, q).toContain(">No matches<");
      expect(markup, q).not.toContain('aria-label="Set sp');
    }
    state.current = "m5";
    expect(await render("reef shelf")).toContain(">1 match<");
  });

  it("renders the same on the full data as on data with no hidden text, and names no hidden spot, at every mission", async () => {
    const checked = mixedChecked(spots);
    const leaks: string[] = [];
    let spotPages = 0;
    for (const mission of spots.missions) {
      state.current = mission.slug;
      state.checked = checked;
      const ref = withoutHidden(spots, mission.slug);
      // Set ids are short slugs a class name could contain: check names only.
      const banned = bannedAt(spots, mission.slug).filter(
        ([kind, text]) => kind !== "set" || text.startsWith("Set "),
      );
      const visibleText = visibleTextAt(spots, mission.slug);
      for (const query of new Set(leakQueries(spots, mission.slug))) {
        state.data = spots;
        const markup = await render(query);
        state.data = ref;
        const bare = await render(query);
        if (markup.includes("Set sp")) spotPages++;
        if (markup !== bare)
          leaks.push(`${mission.slug}: differs on "${query}"`);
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
    // Some queries must reach spot results, or the comparison is vacuous.
    expect(spotPages).toBeGreaterThan(0);
    expect(leaks).toEqual([]);
  });
});
