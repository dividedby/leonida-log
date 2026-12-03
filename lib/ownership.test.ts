import { describe, expect, it } from "vitest";
import { checklistView } from "./checklist";
import { parseCurated, type CuratedData } from "./curated";
import { isPoiMarkable, isTickable, lockedSummary } from "./gates";
import { areaPlacesView, placesView } from "./places";
import { ownedCurated, type Owns } from "./ownership";
import { searchView } from "./search";
import { fixtureData, fixtureRaw } from "./test-fixtures/curated";

const NEITHER: Owns = { ultimate: false, "gta-plus": false };
const ULTIMATE: Owns = { ultimate: true, "gta-plus": false };
const PLUS: Owns = { ultimate: false, "gta-plus": true };
const BOTH: Owns = { ultimate: true, "gta-plus": true };

// Item a (visible from m1) needs Ultimate, item b (m2) needs GTA+, and c is
// untagged. Shop sh1 (m1) needs Ultimate and landmark lm1 (m1) needs GTA+.
function tagged(): CuratedData {
  const raw = fixtureRaw();
  raw.itemFiles.m3.items[0].requires = "ultimate";
  raw.itemFiles.m3.items[1].requires = "gta-plus";
  const pois = raw.pois.pois;
  const at = (id: string) => pois.find((p) => p.id === id)!;
  at("sh1").requires = "ultimate";
  at("lm1").requires = "gta-plus";
  return parseCurated(raw);
}

const data = tagged();
const itemIds = (d: CuratedData) => d.items.map((i) => i.id);
const poiIds = (d: CuratedData) => d.pois.map((p) => p.id);

describe("ownedCurated", () => {
  it.each([
    {
      name: "neither",
      owns: NEITHER,
      hidden: ["a", "b"],
      hiddenPois: ["sh1", "lm1"],
    },
    { name: "Ultimate", owns: ULTIMATE, hidden: ["b"], hiddenPois: ["lm1"] },
    { name: "GTA+", owns: PLUS, hidden: ["a"], hiddenPois: ["sh1"] },
    { name: "both", owns: BOTH, hidden: [], hiddenPois: [] },
  ])("with $name owned hides exactly what needs the rest", (c) => {
    const owned = ownedCurated(data, c.owns);
    expect(itemIds(owned)).toEqual(
      itemIds(data).filter((id) => !c.hidden.includes(id)),
    );
    expect(poiIds(owned)).toEqual(
      poiIds(data).filter((id) => !c.hiddenPois.includes(id)),
    );
  });

  it("leaves everything else alone", () => {
    const owned = ownedCurated(data, NEITHER);
    expect(owned.missions).toBe(data.missions);
    expect(owned.optionalMissions).toBe(data.optionalMissions);
    expect(owned.trophies).toBe(data.trophies);
    expect(owned.areas).toBe(data.areas);
    expect(owned.items.find((i) => i.id === "c")).toBe(
      data.items.find((i) => i.id === "c"),
    );
  });

  it("does not mutate its input", () => {
    const before = itemIds(data);
    ownedCurated(data, NEITHER);
    expect(itemIds(data)).toEqual(before);
    expect(data.items.find((i) => i.id === "a")?.requires).toBe("ultimate");
  });

  it("returns the same object when nothing is hidden", () => {
    expect(ownedCurated(data, BOTH)).toBe(data);
    const plain = fixtureData();
    expect(ownedCurated(plain, NEITHER)).toBe(plain);
  });

  it("returns the same filtered object for the same data and ownership", () => {
    expect(ownedCurated(data, NEITHER)).toBe(
      ownedCurated(data, { ...NEITHER }),
    );
    expect(ownedCurated(data, ULTIMATE)).not.toBe(ownedCurated(data, PLUS));
  });
});

// The screens read the filtered data, so none carries an ownership rule.
describe("an unowned entry on the screens", () => {
  const hidden = ownedCurated(data, NEITHER);

  it("is absent from the checklist", () => {
    const rows = (d: CuratedData, current: string) =>
      checklistView(d, current, new Set())
        .sections.flatMap((s) => s.rows)
        .map((r) => r.id);
    expect(rows(data, "m2")).toEqual(expect.arrayContaining(["a", "b"]));
    expect(rows(hidden, "m2")).not.toContain("a");
    expect(rows(hidden, "m2")).not.toContain("b");
  });

  it("is left out of the locked count", () => {
    const gate = data.gates[0];
    // At m1, b (m2, GTA+) and c (m3) are locked.
    const all = lockedSummary(data, gate, "m1").count;
    expect(lockedSummary(hidden, gate, "m1").count).toBe(all - 1);
  });

  it("is absent from Search", () => {
    const text = (d: CuratedData) =>
      JSON.stringify(searchView(d, "m3", new Set(), "Item"));
    expect(text(data)).toContain("Item a");
    expect(text(hidden)).not.toContain("Item a");
    expect(text(hidden)).not.toContain("Item b");
    expect(text(hidden)).toContain("Item c");
  });

  it("can't be ticked, even by a forged form", () => {
    expect(isTickable(data, "a", "m2")).toBe(true);
    expect(isTickable(hidden, "a", "m2")).toBe(false);
    expect(isTickable(hidden, "b", "m2")).toBe(false);
  });

  it("is absent from Places, the area sheets and Search, and can't be marked found", () => {
    const names = (d: CuratedData) =>
      JSON.stringify(placesView(d, "m2", new Set()));
    expect(names(data)).toContain("Place sh1");
    expect(names(data)).toContain("Place lm1");
    expect(names(hidden)).not.toContain("Place sh1");
    expect(names(hidden)).not.toContain("Place lm1");

    const sheet = (d: CuratedData) =>
      JSON.stringify(areaPlacesView(d, "m2", "r1", new Set()));
    expect(sheet(data)).toContain("Place sh1");
    expect(sheet(hidden)).not.toContain("Place sh1");

    const found = JSON.stringify(searchView(hidden, "m2", new Set(), "Place"));
    expect(found).not.toContain("Place sh1");
    expect(found).not.toContain("Place lm1");

    expect(isPoiMarkable(data, "lm1", "m2")).toBe(true);
    expect(isPoiMarkable(hidden, "lm1", "m2")).toBe(false);
  });
});
