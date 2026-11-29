import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isAreaVisible, nextGate } from "@/lib/gates";
import { treeData } from "@/lib/test-fixtures/tree";

const state = vi.hoisted(() => ({ current: null as string | null }));
const data = treeData();

vi.mock("server-only", () => ({}));
vi.mock("@/app/actions", () => ({
  setItemChecked: vi.fn(),
  markMissionDone: vi.fn(),
}));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => data,
  getRepository: () => ({
    getProgress: () => ({
      currentMission: state.current,
      spoilerMode: "safe",
    }),
    checkedItemIds: () => new Set<string>(),
  }),
}));

const { default: ItemDetail } = await import("./page");

const render = async (id: string) =>
  renderToStaticMarkup(await ItemDetail({ params: Promise.resolve({ id }) }));

const mapLinks = (markup: string) =>
  [...markup.matchAll(/<a [^>]*href="(\/map\/[^"]+)"[^>]*>([^<]+)<\/a>/g)].map(
    (m) => [m[1], m[2]],
  );

beforeEach(() => {
  state.current = "m1";
});

describe("item detail area path", () => {
  it("links every level, finest first, to its sheet", async () => {
    const markup = await render("g");
    expect(markup).toContain("Area:");
    expect(mapLinks(markup)).toEqual([
      ["/map/d2", "District Two"],
      ["/map/r1", "Region One"],
      ["/map/c1", "County One"],
    ]);
  });

  it("shows a county-level entry's path as the county alone", async () => {
    expect(mapLinks(await render("f"))).toEqual([["/map/c1", "County One"]]);
  });

  it("shows an optional mission's path too", async () => {
    state.current = "m2";
    expect(mapLinks(await render("o2"))).toEqual([["/map/c1", "County One"]]);
  });

  it("shows no area line for an entry with no place", async () => {
    state.current = "m2";
    const markup = await render("o3");
    expect(markup).not.toContain("Area:");
    expect(markup).not.toContain('href="/map/');
  });

  it("names no later area or mission, at every mission", async () => {
    const ids = [
      ...data.items.map((i) => i.id),
      ...data.optionalMissions.map((o) => o.slug),
    ];
    for (const mission of data.missions) {
      state.current = mission.slug;
      for (const id of ids) {
        let markup: string;
        try {
          markup = await render(id);
        } catch {
          continue; // hidden or unknown: the generic 404
        }
        for (const area of data.areas) {
          if (isAreaVisible(data, area, mission.slug)) continue;
          for (const text of [area.name, ...(area.aliases ?? [])]) {
            expect(markup, `${mission.slug}/${id}: ${text}`).not.toContain(
              text,
            );
          }
          expect(markup).not.toContain(`/map/${area.slug}`);
        }
        const gate = nextGate(data, mission.slug);
        for (const later of data.missions) {
          if (later.order <= mission.order || later.slug === gate?.mission) {
            continue;
          }
          expect(markup, `${mission.slug}/${id}: ${later.title}`).not.toContain(
            later.title,
          );
        }
        for (const optional of data.optionalMissions) {
          if (optional.opensOrder <= mission.order) continue;
          expect(
            markup,
            `${mission.slug}/${id}: ${optional.title}`,
          ).not.toContain(optional.title);
        }
      }
    }
  });
});
