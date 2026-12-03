import { EDITIONS, type CuratedData, type Edition } from "./curated";

/** Which paid editions the player owns (ADR 0021). Both false is the standard edition. */
export type Owns = Record<Edition, boolean>;

export const NOT_OWNED: Owns = Object.fromEntries(
  EDITIONS.map((e) => [e, false]),
) as Owns;

const cache = new WeakMap<CuratedData, Map<string, CuratedData>>();

const keyOf = (owns: Owns) => EDITIONS.map((e) => (owns[e] ? 1 : 0)).join("");

/**
 * The curated data a player sees: items and points of interest that need an
 * edition they don't own are removed (ADR 0021). Applied once, where the
 * server hands data to the screens, so no view holds an ownership rule. Not a
 * spoiler gate: it hides, never reveals, and the mission gate still applies on
 * top. Returns `data` itself when nothing is hidden, and the same object for
 * the same data and ownership.
 */
export function ownedCurated(data: CuratedData, owns: Owns): CuratedData {
  const key = keyOf(owns);
  let byKey = cache.get(data);
  if (byKey === undefined) cache.set(data, (byKey = new Map()));
  const hit = byKey.get(key);
  if (hit !== undefined) return hit;

  const shown = (e: { requires?: Edition }) =>
    e.requires === undefined || owns[e.requires];
  const items = data.items.filter(shown);
  const pois = data.pois.filter(shown);
  const owned =
    items.length === data.items.length && pois.length === data.pois.length
      ? data
      : { ...data, items, pois };
  byKey.set(key, owned);
  return owned;
}
