import { describe, expect, it } from "vitest";
import { fixtureData } from "../lib/test-fixtures/curated";
import type { Item } from "../lib/curated";
import { sweepAliases } from "./alias-sweep-lib";

const base = fixtureData().items[0];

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

function sweep(extra: Partial<Item>, titles: string[]) {
  return sweepAliases({
    items: [withSources(extra, titles)],
    optionalMissions: [],
    pois: [],
  }).flatMap((e) => e.candidates);
}

const names = (extra: Partial<Item>, titles: string[]) =>
  sweep(extra, titles).map((c) => c.candidate);

const IGN = "IGN: Laptop Password and Auntie's Place La Perle Location";

describe("sweepAliases", () => {
  it("names the place a guide title has and the entry's text lacks", () => {
    const found = names({}, [IGN]);
    expect(found).toContain("Auntie's Place");
    expect(found).toContain("La Perle");
  });

  it("drops a name the entry's text already has", () => {
    const found = names({ location: "Del Rio Garage (Auntie's place)." }, [
      IGN,
    ]);
    expect(found).not.toContain("Auntie's Place");
    expect(found).toContain("La Perle");
  });

  it("drops a name that is already an alias", () => {
    const found = names({ aliases: ["la perle"] }, [IGN]);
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
});
