import { describe, expect, it } from "vitest";
import { fixtureData } from "../lib/test-fixtures/curated";
import type { Item } from "../lib/curated";
import { sweepAliases, type SweepInput } from "./alias-sweep-lib";

const fixture = fixtureData();
const base = fixture.items[0];

const empty: SweepInput = {
  items: [],
  optionalMissions: [],
  pois: [],
  chapters: [],
  missions: [],
  areas: [],
  trophies: [],
  collectibles: [],
};

function withSources(extra: Partial<Item>, titles: string[]): Item {
  return {
    ...base,
    title: "Solve Vanessa's laptop for a free garage",
    how_to: "Log in to the laptop and drive the Growler out.",
    location: "Bayside Safehouse bedroom.",
    aliases: undefined,
    ...extra,
    sources: titles.map((title, i) => ({
      url: `https://example.com/${i}`,
      title,
      accessed: "2026-11-26",
    })),
  };
}

function run(
  extra: Partial<Item>,
  titles: string[],
  data: Partial<SweepInput> = {},
) {
  return sweepAliases({
    ...empty,
    ...data,
    items: [withSources(extra, titles), ...(data.items ?? [])],
  });
}

const sweep = (extra: Partial<Item>, titles: string[]) =>
  run(extra, titles).entries.flatMap((e) => e.candidates);

const names = (extra: Partial<Item>, titles: string[]) =>
  sweep(extra, titles).map((c) => c.candidate);

describe("sweepAliases", () => {
  it("names the place a guide title has and the entry's text lacks", () => {
    const found = names({}, ["IGN: Auntie's Place, La Perle Location"]);
    expect(found).toContain("Auntie's Place");
    expect(found).toContain("La Perle");
  });

  it("drops a name the entry's text already has", () => {
    const found = names({ location: "Del Rio Garage (Auntie's place)." }, [
      "IGN: Auntie's Place, La Perle Location",
    ]);
    expect(found).not.toContain("Auntie's Place");
    expect(found).toContain("La Perle");
  });

  it("drops a name that is already an alias", () => {
    const found = names({ aliases: ["la perle"] }, [
      "IGN: Auntie's Place, La Perle Location",
    ]);
    expect(found).not.toContain("La Perle");
    expect(found).toContain("Auntie's Place");
  });

  it("drops the outlet prefix and stoplist words", () => {
    const found = names({}, [
      "PowerPyx: GTA 6 Walkthrough Guide - How to Find La Perle in Vice City",
    ]);
    expect(found).toContain("La Perle");
    for (const word of ["PowerPyx", "GTA", "Walkthrough", "Guide", "Find"]) {
      expect(found.some((c) => c.includes(word))).toBe(false);
    }
    expect(found.some((c) => /how to|vice|city/i.test(c))).toBe(false);
  });

  it("counts the entry's sources that name a candidate", () => {
    const found = sweep({}, [
      "IGN: Auntie's Place",
      "Beebom: Auntie's Place Guide",
      "Beebom: Pier Four",
    ]);
    const place = found.find((c) => c.candidate === "Auntie's Place");
    expect(place).toMatchObject({
      candidate: "Auntie's Place",
      sourceTitle: "IGN: Auntie's Place",
      sourceCount: 2,
    });
  });

  it("keeps only the longest run of a title, not the words inside it", () => {
    const { entries, dropped } = run({}, [
      "IGN: Laptop Password and Auntie's Place La Perle Location",
    ]);
    const found = entries[0].candidates.map((c) => c.candidate);
    expect(found).toContain("Auntie's Place La Perle");
    for (const part of ["Auntie's Place", "La Perle", "Perle", "Password"]) {
      expect(found).not.toContain(part);
    }
    expect(dropped.subWindows).toBeGreaterThan(0);
  });

  it("drops the whole name of another curated thing and counts it", () => {
    const data = {
      missions: [{ ...fixture.missions[0], title: "Checking Out" }],
      chapters: [{ ...fixture.chapters[0], title: "Home Sweet Home" }],
      items: [withSources({ id: "other", title: "Pier Four" }, [])],
    };
    const { entries, dropped } = run(
      {},
      [
        "IGN: Checking Out",
        "IGN: Home Sweet Home, Pier Four",
        "IGN: Auntie's Place",
      ],
      data,
    );
    expect(entries[0].candidates.map((c) => c.candidate)).toEqual([
      "Auntie's Place",
    ]);
    expect(dropped.crossRefs).toBe(3);
  });

  it("keeps a candidate that only contains another thing's name", () => {
    const other = withSources({ id: "other", title: "Pier" }, []);
    const found = run({}, ["IGN: Pier Four"], { items: [other] }).entries[0]
      .candidates;
    expect(found.map((c) => c.candidate)).toEqual(["Pier Four"]);
  });
});
