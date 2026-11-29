import { parse } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadCurated } from "@/lib/curated-load";

const state = vi.hoisted(() => ({ current: null as string | null }));
const real = loadCurated();

vi.mock("server-only", () => ({}));
vi.mock("./actions", () => ({ setTheme: vi.fn() }));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => real,
  getRepository: () => ({
    getProgress: () => ({ currentMission: state.current, theme: "system" }),
  }),
}));

const { default: More } = await import("./page");

beforeEach(() => {
  state.current = real.missions[0].slug;
});

describe("/more", () => {
  it("links a Trophies row to /more/trophies, with no count", () => {
    const link = parse(renderToStaticMarkup(More())).querySelector(
      'a[href="/more/trophies"]',
    );
    expect(link?.text.trim()).toBe("Trophies");
    expect(link?.getAttribute("aria-label")).toBe("Trophies");
  });
});
