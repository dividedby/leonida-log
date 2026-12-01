import { describe, expect, it } from "vitest";
import { loadCurated } from "./curated-load";
import { moreView } from "./more";
import { parseCurated } from "./curated";
import { fixtureData, fixtureRaw } from "./test-fixtures/curated";

const data = fixtureData();
const real = loadCurated();

describe("moreView", () => {
  it("shows the current chapter, mission and chapter-relative position", () => {
    expect(moreView(data, "m6", "system").story).toEqual({
      eyebrow: "Chapter 2 · Second Chapter",
      title: "Mission m6",
      position: { number: 2, total: 4 },
    });
  });

  it("offers Romance and Criminal profile rows with fixed subtitles once their screens exist", () => {
    expect(moreView(data, "m1", "system").guidance).toEqual([
      { title: "Romance", href: "/more/romance", subtitle: "Four levels" },
      {
        title: "Criminal profile",
        href: "/more/criminal-profile",
        subtitle: "Five tiers",
      },
    ]);
    expect(moreView(data, "m1", "system")).not.toHaveProperty("research");
  });

  it("offers a row only while its screen has something to show", () => {
    const raw = fixtureRaw();
    for (const l of raw.romance.levels) l.visible_after_mission = "m2";
    for (const e of [...raw.romance.raises, ...raw.romance.lowers]) {
      e.visible_after_mission = "m2";
    }
    for (const t of raw.criminalProfile.tiers) t.visible_after_mission = "m3";
    const staggered = parseCurated(raw);
    const titles = (m: string) =>
      moreView(staggered, m, "system").guidance.map((g) => g.title);
    expect(titles("m1")).toEqual([]);
    expect(titles("m2")).toEqual(["Romance"]);
    expect(titles("m3")).toEqual(["Romance", "Criminal profile"]);
  });

  it("shows neither row before Coming Home on the real data, and both from it", () => {
    const at = real.missions.findIndex((m) => m.slug === "coming-home");
    expect(at).toBeGreaterThan(0);
    for (const m of real.missions.slice(0, at)) {
      expect(moreView(real, m.slug, "system").guidance, m.slug).toEqual([]);
    }
    for (const m of real.missions.slice(at)) {
      expect(
        moreView(real, m.slug, "system").guidance.map((g) => g.href),
        m.slug,
      ).toEqual(["/more/romance", "/more/criminal-profile"]);
    }
  });

  it("passes the theme options through and says spoilers are safe", () => {
    const view = moreView(data, "m1", "dark");
    expect(view.theme.filter((o) => o.selected).map((o) => o.value)).toEqual([
      "dark",
    ]);
    expect(view.spoilers).toBe(
      "Spoilers: safe. Opening later content isn't available in v1.",
    );
  });

  it.each(["nope", "o1"])(
    "throws on the unknown or optional mission %s",
    (slug) => {
      expect(() => moreView(data, slug, "system")).toThrow(slug);
    },
  );
});

describe("moreView leaks (real data)", () => {
  const mains = real.missions;

  it("names no main mission past the current one", () => {
    for (const current of mains) {
      const json = JSON.stringify(moreView(real, current.slug, "system"));
      for (const m of mains) {
        if (m.order <= current.order) continue;
        expect(json, `${current.slug} leaks ${m.slug}`).not.toContain(m.title);
        expect(json, `${current.slug} leaks ${m.slug}`).not.toContain(
          `"${m.slug}"`,
        );
      }
    }
  });

  it("names no optional mission, opened or not", () => {
    for (const current of mains) {
      const json = JSON.stringify(moreView(real, current.slug, "system"));
      for (const o of real.optionalMissions) {
        expect(json, `${current.slug} leaks ${o.slug}`).not.toContain(o.title);
        expect(json, `${current.slug} leaks ${o.slug}`).not.toContain(
          `"${o.slug}"`,
        );
      }
    }
  });

  it("names no later chapter", () => {
    for (const current of mains) {
      const json = JSON.stringify(moreView(real, current.slug, "system"));
      const reached =
        real.chapters.find((c) => c.slug === current.chapter)?.order ?? 0;
      for (const c of real.chapters.filter((c) => c.order > reached)) {
        expect(json, `${current.slug} leaks ${c.slug}`).not.toContain(c.title);
      }
    }
  });
});
