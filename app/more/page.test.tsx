import { parse } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { collectionsView } from "@/lib/collections";
import type { CuratedData } from "@/lib/curated";
import { loadCurated } from "@/lib/curated-load";
import { placesView } from "@/lib/places";
import { spotData } from "@/lib/test-fixtures/curated";

const state = vi.hoisted(() => ({
  current: null as string | null,
  counts: new Map<string, number>(),
  visits: new Set<string>(),
  checked: new Set<string>(),
  data: null as CuratedData | null,
  owns: { ultimate: false, "gta-plus": false },
}));
const real = loadCurated();

vi.mock("server-only", () => ({}));
vi.mock("./actions", () => ({ setTheme: vi.fn(), setOwnership: vi.fn() }));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => state.data ?? real,
  getRepository: () => ({
    getProgress: () => ({
      currentMission: state.current,
      theme: "system",
      owns: state.owns,
    }),
    collectibleCounts: () => state.counts,
    poiVisits: () => state.visits,
    checkedItemIds: () => state.checked,
  }),
}));

const { default: More } = await import("./page");

beforeEach(() => {
  state.current = real.missions[0].slug;
  state.counts = new Map();
  state.visits = new Set();
  state.checked = new Set();
  state.data = null;
  state.owns = { ultimate: false, "gta-plus": false };
});

describe("/more", () => {
  // ADR 0021: one row per edition, an Own and a Don't own button, same pattern as Theme.
  it("offers Own and Don't own for each edition, standard edition by default", () => {
    const root = parse(renderToStaticMarkup(More()));
    const group = (label: string) =>
      root.querySelectorAll('[role="group"]').find((g) => {
        const id = g.getAttribute("aria-labelledby") ?? "";
        return root.querySelector(`#${id}`)?.text === label;
      });
    for (const label of ["Ultimate Edition", "GTA+"]) {
      const buttons = group(label)?.querySelectorAll("button") ?? [];
      expect(buttons.map((b) => b.text)).toEqual(["Own", "Don't own"]);
      expect(buttons.map((b) => b.getAttribute("aria-pressed"))).toEqual([
        "false",
        "true",
      ]);
    }
    expect(root.text).toContain("What you own");
  });

  it("marks Own as pressed for an owned edition only", () => {
    state.owns = { ultimate: true, "gta-plus": false };
    const root = parse(renderToStaticMarkup(More()));
    const pressed = (edition: string) =>
      root
        .querySelectorAll(`button[name="owned"]`)
        .filter(
          (b) =>
            b
              .closest("form")
              ?.querySelector(`input[name="edition"]`)
              ?.getAttribute("value") === edition,
        )
        .filter((b) => b.getAttribute("aria-pressed") === "true")
        .map((b) => b.getAttribute("value"));
    expect(pressed("ultimate")).toEqual(["1"]);
    expect(pressed("gta-plus")).toEqual(["0"]);
  });

  it("links a Trophies row to /more/trophies, with no count", () => {
    const link = parse(renderToStaticMarkup(More())).querySelector(
      'a[href="/more/trophies"]',
    );
    expect(link?.text.trim()).toBe("Trophies");
    expect(link?.getAttribute("aria-label")).toBe("Trophies");
  });

  it("links a Collections row under Trophies with the sets at 100% over the visible sets", () => {
    const last = real.missions[real.missions.length - 1].slug;
    state.current = last;
    const view = collectionsView(real, last, new Map());
    // Hand-counted sets only: a complete set reaches 100% from ticks (ADR 0023).
    const stored = view.groups
      .flatMap((g) => g.rows)
      .filter((r) => !r.complete)
      .slice(0, 2);
    expect(stored).toHaveLength(2);
    state.counts = new Map(stored.map((r) => [r.id, r.total]));
    const root = parse(renderToStaticMarkup(More()));
    const hrefs = root.querySelectorAll("a").map((a) => a.getAttribute("href"));
    expect(hrefs.indexOf("/more/collections")).toBe(
      hrefs.indexOf("/more/trophies") + 1,
    );
    const link = root.querySelector('a[href="/more/collections"]');
    const subtitle = `${stored.length} of ${view.header.visible} sets at 100%`;
    expect(link?.text).toContain(subtitle);
    expect(link?.getAttribute("aria-label")).toBe(`Collections, ${subtitle}`);
  });

  it("counts a complete set at 100% from its ticked spots, not its stored count (ADR 0023)", () => {
    const spots = spotData();
    state.data = spots;
    state.current = "m6";
    const subtitle = () =>
      parse(renderToStaticMarkup(More()))
        .querySelector('a[href="/more/collections"]')
        ?.getAttribute("aria-label");
    const base = collectionsView(spots, "m6", new Map(), new Set()).header;
    state.counts = new Map([["sp1", 4]]);
    expect(subtitle()).toBe(
      `Collections, ${base.at100} of ${base.visible} sets at 100%`,
    );
    state.checked = new Set(["sp1-01", "sp1-02", "sp1-03", "sp1-04"]);
    expect(subtitle()).toBe(
      `Collections, ${base.at100 + 1} of ${base.visible} sets at 100%`,
    );
  });

  it("counts visible sets only, so an early mission never shows the full total", () => {
    state.current = "ambulance-chaser";
    const all = real.collectibles.length;
    const visible = collectionsView(real, state.current, new Map()).header
      .visible;
    expect(visible).toBeGreaterThan(0);
    expect(visible).toBeLessThan(all);
    const link = parse(renderToStaticMarkup(More())).querySelector(
      'a[href="/more/collections"]',
    );
    expect(link?.text).toContain(`0 of ${visible} sets at 100%`);
  });

  it("gives the Collections row no subtitle while no set is visible", () => {
    state.current = real.missions[0].slug;
    expect(collectionsView(real, state.current, new Map()).header.visible).toBe(
      0,
    );
    const link = parse(renderToStaticMarkup(More())).querySelector(
      'a[href="/more/collections"]',
    );
    expect(link?.text.trim()).toBe("Collections");
    expect(link?.getAttribute("aria-label")).toBe("Collections");
  });

  it("links a Places row under Collections with N of M found over the visible discovery POIs", () => {
    const mid = real.missions[Math.floor(real.missions.length / 2)].slug;
    state.current = mid;
    const view = placesView(real, mid, new Set());
    expect(view.header.visible).toBeGreaterThan(0);
    const found = view.sections
      .flatMap((s) => s.rows)
      .filter((r) => r.found !== undefined)
      .slice(0, 2);
    state.visits = new Set([...found.map((r) => r.id), "orphan-poi"]);
    const root = parse(renderToStaticMarkup(More()));
    const hrefs = root.querySelectorAll("a").map((a) => a.getAttribute("href"));
    expect(hrefs.indexOf("/more/places")).toBe(
      hrefs.indexOf("/more/collections") + 1,
    );
    const link = root.querySelector('a[href="/more/places"]');
    const subtitle = `${found.length} of ${view.header.visible} found`;
    expect(link?.text).toContain(subtitle);
    expect(link?.getAttribute("aria-label")).toBe(`Places, ${subtitle}`);
  });

  it("gives the Places row no subtitle while no discovery POI is visible", () => {
    state.current = real.missions[0].slug;
    state.visits = new Set(real.pois.map((p) => p.id));
    expect(placesView(real, state.current, state.visits).header.visible).toBe(
      0,
    );
    const link = parse(renderToStaticMarkup(More())).querySelector(
      'a[href="/more/places"]',
    );
    expect(link?.text.trim()).toBe("Places");
    expect(link?.getAttribute("aria-label")).toBe("Places");
  });

  it("links Romance and Criminal profile NavRows under Places with fixed subtitles, from Coming Home", () => {
    state.current = "coming-home";
    const root = parse(renderToStaticMarkup(More()));
    const hrefs = root.querySelectorAll("a").map((a) => a.getAttribute("href"));
    expect(hrefs.indexOf("/more/romance")).toBe(
      hrefs.indexOf("/more/places") + 1,
    );
    expect(hrefs.indexOf("/more/criminal-profile")).toBe(
      hrefs.indexOf("/more/romance") + 1,
    );
    const romance = root.querySelector('a[href="/more/romance"]');
    expect(romance?.text).toContain("Romance");
    expect(romance?.text).toContain("Four levels");
    expect(romance?.getAttribute("aria-label")).toBe("Romance, Four levels");
    const profile = root.querySelector('a[href="/more/criminal-profile"]');
    expect(profile?.getAttribute("aria-label")).toBe(
      "Criminal profile, Five tiers",
    );
  });

  it("shows neither row before Coming Home, and no Research in progress placeholder ever", () => {
    for (const m of real.missions) {
      state.current = m.slug;
      const markup = renderToStaticMarkup(More());
      expect(markup, m.slug).not.toContain("Research in progress");
      const before =
        m.order < real.missions.find((x) => x.slug === "coming-home")!.order;
      expect(markup.includes("/more/romance"), m.slug).toBe(!before);
      expect(markup.includes("/more/criminal-profile"), m.slug).toBe(!before);
    }
  });
});
