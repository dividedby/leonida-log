import { describe, expect, it } from "vitest";
import { parseCurated } from "./curated";
import { loadCurated } from "./curated-load";
import { profileView } from "./criminal-profile";
import { fixtureData, fixtureRaw } from "./test-fixtures/curated";

// Fixture tiers: Professional and Hardened (m1), Violent and Psycho (m3),
// Irredeemable (m7). Moves read "What moves you to <tier>.", effects "What
// <tier> does in play."
const data = fixtureData();
const real = loadCurated();

describe("profileView", () => {
  it("throws on an unknown or optional mission", () => {
    expect(() => profileView(data, "nope")).toThrow("nope");
    expect(() => profileView(data, "o1")).toThrow("o1");
  });

  it("lists the visible tiers in order, numbered by their place among all five", () => {
    expect(profileView(data, "m1")?.tiers).toEqual([
      {
        tier: "Professional",
        number: 1,
        moves: "What moves you to Professional.",
        effects: "What Professional does in play.",
      },
      {
        tier: "Hardened",
        number: 2,
        moves: "What moves you to Hardened.",
        effects: "What Hardened does in play.",
      },
    ]);
  });

  it("adds a tier once its mission is reached, and never earlier", () => {
    const names = (m: string) => profileView(data, m)?.tiers.map((t) => t.tier);
    expect(names("m2")).toEqual(["Professional", "Hardened"]);
    expect(names("m3")).toEqual([
      "Professional",
      "Hardened",
      "Violent",
      "Psycho",
    ]);
    expect(names("m6")).toHaveLength(4);
    expect(names("m7")).toHaveLength(5);
  });

  it("keeps the real position when an earlier tier is hidden", () => {
    const raw = fixtureRaw();
    raw.criminalProfile.tiers[0].visible_after_mission = "m4";
    const view = profileView(parseCurated(raw), "m3");
    expect(view?.tiers.map((t) => [t.tier, t.number])).toEqual([
      ["Hardened", 2],
      ["Violent", 3],
      ["Psycho", 4],
    ]);
  });

  it("is null while no tier is visible", () => {
    const raw = fixtureRaw();
    for (const t of raw.criminalProfile.tiers) t.visible_after_mission = "m2";
    const later = parseCurated(raw);
    expect(profileView(later, "m1")).toBeNull();
    expect(profileView(later, "m2")?.tiers).toHaveLength(5);
  });

  it("is null before Coming Home on the real data and holds all five from it", () => {
    const at = real.missions.findIndex((m) => m.slug === "coming-home");
    expect(at).toBeGreaterThan(0);
    for (const m of real.missions.slice(0, at)) {
      expect(profileView(real, m.slug), m.slug).toBeNull();
    }
    expect(profileView(real, "coming-home")?.tiers.map((t) => t.tier)).toEqual([
      "Professional",
      "Hardened",
      "Violent",
      "Psycho",
      "Irredeemable",
    ]);
  });

  it("names no mission or optional mission on the real data", () => {
    for (const current of real.missions) {
      const json = JSON.stringify(profileView(real, current.slug));
      for (const m of real.missions) {
        expect(json, `${current.slug} names ${m.slug}`).not.toContain(m.title);
      }
      for (const o of real.optionalMissions) {
        expect(json, `${current.slug} names ${o.slug}`).not.toContain(o.title);
      }
    }
  });
});
