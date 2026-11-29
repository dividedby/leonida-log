import { parseCurated, type CuratedData } from "../curated";
import { type FixtureRaw } from "./curated";
import { placedRaw } from "./placed";

type Obj = Record<string, unknown>;

/**
 * The placed fixture grown into a full county > region > district tree, for the
 * map's kind-aware view models. On top of placedRaw (c1 "County One" m1 holding
 * r1 m1 and r2 m5; d1 under r2 m6):
 *   - d2 "District Two" under r1 (m1)
 *   - d3 "Town Three" under c1 (m3): a county-parented district
 *   - c2 "County Two" (m4) with r3 "Region Three" (m4) and the county-parented
 *     d4 "Town Four" (m5)
 * and rows on them: f (m1) on c1 and g (m1) on d2, h (m3) on d3, i (m5) on r3
 * and j (m7) on d4; optional o2 on c1. Every placement obeys the curated rules.
 * The regions in file order are r1, r2, r3, so r2's index stays 1.
 */
export function treeRaw(): FixtureRaw {
  const raw = placedRaw();
  const source = raw.areas.areas[0].sources;
  const area = (
    slug: string,
    name: string,
    visibleAfter: string,
    kind: string,
    parent?: string,
  ): Obj => ({
    slug,
    name,
    kind,
    ...(parent !== undefined && { parent }),
    visible_after_mission: visibleAfter,
    sources: source,
  });
  raw.areas.areas.push(
    area("d2", "District Two", "m1", "district", "r1"),
    area("d3", "Town Three", "m3", "district", "c1"),
    area("c2", "County Two", "m4", "county"),
    area("r3", "Region Three", "m4", "region", "c2"),
    area("d4", "Town Four", "m5", "district", "c2"),
  );
  const item = (id: string, gate: string, visibleAfter: string, a: string) => {
    const base = raw.itemFiles.m3.items[0];
    return {
      ...base,
      id,
      title: `Item ${id}`,
      before_gate: gate,
      visible_after_mission: visibleAfter,
      area: a,
    };
  };
  raw.itemFiles.m3.items.push(
    item("f", "m3", "m1", "c1"),
    item("g", "m3", "m1", "d2"),
    item("h", "m3", "m3", "d3"),
  );
  raw.itemFiles.m7.items.push(
    item("i", "m7", "m5", "r3"),
    item("j", "m7", "m7", "d4"),
  );
  const o2 = raw.missions.missions.find((m) => m.slug === "o2");
  if (!o2) throw new Error("no fixture entry o2");
  o2.area = "c1";
  return raw;
}

export function treeData(): CuratedData {
  return parseCurated(treeRaw());
}
