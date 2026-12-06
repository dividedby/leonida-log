# 21. Owned editions: hide content the player does not own

Date: 2026-12-02
Status: Accepted. Extends [ADR 0002](0002-spoiler-gating-by-current-mission.md): see Extends.

## Context

Some curated entries only apply to a paid edition: the Ultimate Edition vehicles, the Retro Build and three shops, and (in the game) GTA+ perks. A standard-edition player sees checklist rows, counts, Map places and search hits they can never complete. The owner approved hiding them on 2026-12-02, with the three Ultimate-only shops in the same change and a standard-edition default for every install.

## Decision

- **Field:** an optional `requires` on items and POIs: `ultimate` or `gta-plus`. Missions, trophies, challenges and collectible sets reject it. Four items carry `ultimate`: `dominator-buggy`, `ultimate-edition-squalo`, `ultimate-edition-vehicles` and `ultimate-edition-retro-build`. Three POIs do too: `rideout-customs`, `one-eyed-willies-auto-shop` and `stock-305` (KeenGamer says each comes with the Ultimate Edition). No entry carries `gta-plus` yet. Passing mentions in other text (`gates.yaml`, the 1010 murals, the collections overview) stay untagged: text is not an entry.
- **Setting:** "What you own" on More > Settings: one row per edition (Ultimate Edition, GTA+), each with "Own" and "Don't own" buttons (`aria-pressed`, no client JS), the same pattern as the Theme control. Stored as `owns_ultimate` and `owns_gta_plus` on `progress` (integer, default 0). The default for new and existing installs is the standard edition: both unowned, so tagged entries are hidden.
- **Where it applies:** one filter, `ownedCurated` (`lib/ownership.ts`), removes items and POIs whose `requires` is unowned from the `CuratedData` the server hands every screen (`getCurated`). Checklists, gate and locked counts, Done, the Map and area sheets, Places, search and tick and found-mark validation all read the filtered data, so none holds its own rule, and `lib/search.ts` is unchanged. The repository is built from the unfiltered data (`getBaseCurated`), so stored ticks and found marks for hidden entries remain and count nowhere, as for any entry hidden again.
- **Not a spoiler gate:** ownership is something the player knows; hiding by it needs no oracle test of its own. The mission gate still applies on top, and `spoilerMode` is unchanged.
- **Migration:** expand-only (two columns with defaults, no CHECK). The previous release ignores them. No contract step.

## Consequences

- Existing installs become standard-edition on deploy until the owner toggles Own.
- `getCurated()` needs the database, as `getRepository()` does. Every caller is already `force-dynamic`.
- Adding an edition-only entry is a one-line tag; a new edition needs an `EDITIONS` value, a column and a row in the setting.
- The Fitness challenges, collectible sets and trophies can't be tagged yet; add `requires` to a kind when one needs it.

## Extends

ADR 0002: adds a second filter, ownership, applied before the mission gate; it hides, never reveals.
