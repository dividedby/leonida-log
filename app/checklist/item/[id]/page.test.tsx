import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isAreaVisible, isSetVisible, nextGate } from "@/lib/gates";
import { parseCurated } from "@/lib/curated";
import { addSections } from "@/lib/test-fixtures/curated";
import { thrownDigest } from "@/lib/test-fixtures/next";
import { treeRaw } from "@/lib/test-fixtures/tree";

const state = vi.hoisted(() => ({ current: null as string | null }));

// The tree fixture with aliases (ADR 0020): visible at m1 are items a and g and
// optional o1; item d (m5) and optional o4 (opens m5) are hidden then.
// Related collections (addSections): item a relates to sec1 (m2) and sp3 (m5),
// optional o1 to sp1 (m1), s2 (m1, no spots) and sp3 (m5).
const raw = addSections(treeRaw());
const entry = (list: Record<string, unknown>[], id: string) =>
  list.find((e) => e.id === id || e.slug === id)!;
const items = Object.values(raw.itemFiles).flatMap((f) => f.items);
entry(items, "a").aliases = ["Two Wheeler", "The Bike"];
entry(items, "d").aliases = ["Moonlit Dig"];
entry(raw.missions.missions, "o1").aliases = ["Vows Party"];
entry(raw.missions.missions, "o4").aliases = ["Midnight Dip"];
const data = parseCurated(raw);

vi.mock("server-only", () => ({}));
vi.mock("@/app/actions", () => ({
  setItemChecked: vi.fn(),
  markMissionDone: vi.fn(),
}));
vi.mock("@/lib/server/data", () => ({
  getCurated: () => data,
  getRepository: () => ({
    getProgress: () => ({ currentMission: state.current }),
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

describe("item detail aliases (ADR 0020)", () => {
  it("shows one muted line, under the Back link and above the area line", async () => {
    const markup = await render("a");
    expect(markup).toContain("Also called Two Wheeler, The Bike.</p>");
    expect(markup.match(/Also called/g)).toHaveLength(1);
    expect(markup.indexOf("Back to checklist")).toBeLessThan(
      markup.indexOf("Also called"),
    );
    expect(markup.indexOf("Also called")).toBeLessThan(markup.indexOf("Area:"));
    expect(markup.indexOf("Also called")).toBeLessThan(
      markup.indexOf("How to"),
    );
  });

  it("shows an optional mission's aliases", async () => {
    expect(await render("o1")).toContain("Also called Vows Party.");
  });

  it("shows no line for an entry without aliases", async () => {
    expect(await render("g")).not.toContain("Also called");
  });

  it("is the same 404 for a hidden entry that has aliases", async () => {
    const hidden = await thrownDigest(() => render("d"));
    expect(hidden).toBe(await thrownDigest(() => render("nope")));
    expect(await thrownDigest(() => render("o4"))).toBe(hidden);
  });

  it("shows an alias once the entry is reached, not before", async () => {
    state.current = "m5";
    expect(await render("d")).toContain("Also called Moonlit Dig.");
    expect(await render("o4")).toContain("Also called Midnight Dip.");
  });

  it("names no hidden entry's alias on any page, at every mission", async () => {
    const hiddenAliases = (mission: number) => [
      ...data.items
        .filter(
          (i) =>
            data.missions.find((m) => m.slug === i.visible_after_mission)!
              .order > mission,
        )
        .flatMap((i) => i.aliases ?? []),
      ...data.optionalMissions
        .filter((o) => o.opensOrder > mission)
        .flatMap((o) => o.aliases ?? []),
    ];
    for (const m of data.missions) {
      state.current = m.slug;
      for (const id of [
        ...data.items.map((i) => i.id),
        ...data.optionalMissions.map((o) => o.slug),
      ]) {
        let markup: string;
        try {
          markup = await render(id);
        } catch {
          continue; // hidden or unknown: the generic 404
        }
        for (const alias of hiddenAliases(m.order)) {
          expect(markup, `${m.slug}/${id}: ${alias}`).not.toContain(alias);
        }
      }
    }
  });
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

describe("item detail related collections (ADR 0023 amendment)", () => {
  const links = (markup: string) =>
    [
      ...markup.matchAll(
        /<a [^>]*href="(\/more\/collections\/[^"]+)"[^>]*>([^<]+)<\/a>/g,
      ),
    ].map((m) => [m[1], m[2]]);

  it("shows no line while every related set is hidden", async () => {
    // m1: sec1 opens at m2 and sp3 at m5.
    const markup = await render("a");
    expect(markup).not.toContain("Collections:");
    expect(links(markup)).toEqual([]);
  });

  it("links each related set that shows, in the listed order, under the Area line", async () => {
    state.current = "m5";
    const markup = await render("a");
    expect(links(markup)).toEqual([
      ["/more/collections/sec1", "Set sec1"],
      ["/more/collections/sp3", "Set sp3"],
    ]);
    expect(markup).toContain("Collections: ");
    expect(markup.indexOf("Area:")).toBeGreaterThan(-1);
    expect(markup.indexOf("Area:")).toBeLessThan(
      markup.indexOf("Collections:"),
    );
    expect(markup.indexOf("Collections:")).toBeLessThan(
      markup.indexOf("How to"),
    );
  });

  it("lists only the sets that show, as the mission advances", async () => {
    state.current = "m2";
    expect(links(await render("a"))).toEqual([
      ["/more/collections/sec1", "Set sec1"],
    ]);
  });

  it("leaves out a visible set that lists no spots, and has no page", async () => {
    // o1: sp1 has spots, s2 is visible but lists none, sp3 is hidden until m5.
    for (const mission of ["m1", "m4"]) {
      state.current = mission;
      const markup = await render("o1");
      expect(links(markup), mission).toEqual([
        ["/more/collections/sp1", "Set sp1"],
      ]);
      expect(markup).not.toContain("Set s2");
      expect(markup).not.toContain("/more/collections/s2");
    }
    state.current = "m5";
    expect(links(await render("o1"))).toEqual([
      ["/more/collections/sp1", "Set sp1"],
      ["/more/collections/sp3", "Set sp3"],
    ]);
  });

  it("shows no line for an entry that names no collection", async () => {
    state.current = "m5";
    expect(await render("g")).not.toContain("Collections:");
  });

  it("names no hidden related set or its page on any detail page, at every mission", async () => {
    const ids = [
      ...data.items.map((i) => i.id),
      ...data.optionalMissions.map((o) => o.slug),
    ];
    for (const mission of data.missions) {
      state.current = mission.slug;
      const hidden = data.collectibles.filter(
        (s) => !isSetVisible(data, s, mission.slug),
      );
      for (const id of ids) {
        let markup: string;
        try {
          markup = await render(id);
        } catch {
          continue; // hidden or unknown: the generic 404
        }
        for (const set of hidden) {
          expect(markup, `${mission.slug}/${id}: ${set.name}`).not.toContain(
            set.name,
          );
          expect(markup, `${mission.slug}/${id}: ${set.id}`).not.toContain(
            `/more/collections/${set.id}"`,
          );
        }
      }
    }
  });

  it("has hidden related sets to leak, so the sweep proves something", () => {
    const hiddenAt = (mission: string) =>
      ["sec1", "sp3"].filter(
        (id) =>
          !isSetVisible(
            data,
            data.collectibles.find((s) => s.id === id)!,
            mission,
          ),
      );
    expect(hiddenAt("m1")).toEqual(["sec1", "sp3"]);
    expect(hiddenAt("m4")).toEqual(["sp3"]);
  });
});
