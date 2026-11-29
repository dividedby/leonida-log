import { parse } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { collectionsView } from "@/lib/collections";
import { loadCurated } from "@/lib/curated-load";

const state = vi.hoisted(() => ({
  current: null as string | null,
  counts: new Map<string, number>(),
}));
const real = loadCurated();

vi.mock("server-only", () => ({}));
vi.mock("./actions", () => ({ setTheme: vi.fn() }));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => real,
  getRepository: () => ({
    getProgress: () => ({ currentMission: state.current, theme: "system" }),
    collectibleCounts: () => state.counts,
  }),
}));

const { default: More } = await import("./page");

beforeEach(() => {
  state.current = real.missions[0].slug;
  state.counts = new Map();
});

describe("/more", () => {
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
    const stored = view.groups[0].rows.slice(0, 2);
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
});
