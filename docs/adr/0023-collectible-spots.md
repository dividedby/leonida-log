# 23. Collectible spots: a set lists where each one is, by area, and counts its ticked spots

Date: 2026-12-03
Status: Accepted (owner grilling 2026-12-03). Amends [ADR 0016](0016-collectible-counters.md). Extends [ADR 0002](0002-spoiler-gating-by-current-mission.md), [ADR 0010](0010-map-by-area.md), [ADR 0015](0015-search.md) and [ADR 0018](0018-points-of-interest.md): see Amends and Extends.

## Context

A Collectible set (ADR 0016) is a counter: one number per set, set by hand from the game's own Progress screen. The owner asked for more: open a set and see where every one is, as the guides do for dive sites, cards and street art. The findable sets hold about 950 spots: stunt jumps 397, cocaine flamingos 125, Ahol street art 112, WAiNK locations 108, hoops 100, reading material 34, underwater discoveries 33, meditation spots 18, Kenton sets 7, plus the trading cards.

Three options were weighed: spot lists by area, a real map with pins, and a link out to a guide. The owner chose spot lists, built on one pilot set first. A to-scale map with real positions is planned ("We haven't gotten to the accurate map but we will soon"), so this design must leave room for positions without adding them.

The pilot is the 33 underwater discoveries. They are a separate set from Kenton's dive-site treasures (Search the Dive Sites, the Kenton sets), which the rollout takes next.

## Decision

### Data

- A set in `collectibles.yaml` may carry `spots[]`. Each spot has:
  - `id`: a slug, unique across the shared id space (items, optional and main missions, challenges, trophies, collectible sets, POIs and spots). Convention: the set's id stem and a two-digit number (`underwater-01`).
  - `area` (required): a known area slug, at the finest sourced level (ADR 0011). No x/y and no pins: ADR 0010 and 0018 stand.
  - `location` (required): one line, at most 20 words, in our own words: how to find it. It is the spot's row label. It names no source.
  - `visible_after_mission` (required): a known main mission, at or after the set's own.
  - `sources[]` (at least one) and `evidence` (required on every spot, background only, stripped on load, ADR 0008).
- **Validation:** a spot is never visible before its set or its area: its `visible_after_mission` is at or after the set's, and its area's is at or before the spot's. A set lists at most `total` spots. Spot ids are unique and checked against every other id list.
- **Text rules:** a spot's `location` is renderable text and passes every rule at the spot's gate: the item text and mission-title rule, the chapter-name rule, the area-name rule, the item-title rule, the hidden trophy and hidden POI name rules, and the source-name rule (`sourceNameLeaks`, ADR 0008 note of 2026-12-03). It must not be a near copy of the research run's one-line source summaries (`nearCopies`, `lib/trophy-text.ts`), checked against a test fixture as for mission descriptions (ADR 0022).
- **Room for a real map:** a later ADR may add an optional position to a spot. Nothing here depends on there being none, and spot ids are stable so a position can attach to them.

### Counting (amends ADR 0016)

- **A set is complete** when it lists exactly `total` spots. Data PRs may ship a set's spots in batches, so a set can be partial for a while.
- **Complete set:** its found count is the number of its ticked spots that are visible. The CounterRow's stepper gives way to a read-only "N of M found" with the same bar and target ticks. A tick on a hidden spot counts nowhere.
- **Partial set or no spots:** the manual counter stays as in ADR 0016. Spots on a partial set are listed and tickable but don't drive the counter.
- **Migrating a manual count (owner ruling):** when a set becomes complete, its stored `collectible_counts` row stays as it is and stops driving the bar. While that stored count is above the ticked count, the set's page shows one muted line, "You had counted N before spots were listed". The line goes once the ticks reach N. Nothing is deleted or rewritten.
- `setCollectibleCount` rejects a write to a complete set with the same generic `Invalid request`.

### Storage (no DB change)

- A spot tick is a row in `item_checks` keyed by the spot id, written through the existing `toggleCheck` path: `isTickable` and the repository's known-id set learn spot ids, and a hidden or unknown spot gets the generic error.
- No migration. The previous release never reads a spot id: every count it shows looks ticks up by its own known ids. A failed deploy that rolls the image back leaves rows it ignores.

### Gating (extends ADR 0002)

- A spot is visible when its set is visible, its `visible_after_mission` is at or before the current mission, and its area is visible.
- A hidden spot is never named, nor its area or text. Only counts show, and only where a LockedRow already may.

### Surfaces

- **Set page** `/more/collections/[id]`: a CounterRow (or the read-only count on a complete set), then the visible spots grouped by area in `areas.yaml` order, each a tickable row under a CategoryHeader with done/total for that area. Hidden spots show as one LockedRow at the foot ("N more spots unlock after {mission}"). A hidden, unknown or spot-less set is the same 404. The Collections screen links a set's row to it only when the set lists spots.
- **Map area sheets:** after Places, one CategoryHeader per set that has visible spots in the sheet's scope (`placedSet`), named for the set and linking to its page, with done/total, then those spots, tickable, with an area tag where the spot's area is finer than the sheet. No LockedRow and no hidden count (ADR 0010). Region badges keep counting checklist rows only (owner ruling). "Collectibles" is already a checklist category, so the headers are set names.
- **Search:** visible spots match on their `location` and their set's `name`, grouped by set on the results page after Places, with area tags. The no-oracle fixture removes hidden spots, and the leak queries gain every hidden spot's id and text (ADR 0015).
- **Not on Home** or the checklist. A spot is not an item and is on no gate's checklist.
- The set page, the partial-set page, the Collections link and the two new sections are mocked in the design reference (v23, "Collectible spots").
- **Partial set page:** keeps the stepper, with one muted line: "More spots are on the way. Keep the count by hand until the list is complete."

## Amends

- **ADR 0016, Counter semantics and Write path:** a complete set's count is its visible ticked spots, not the stored count, and a write to it is rejected. Sets without a complete list keep the stored count.
- **ADR 0016, Search and Consequences:** "sets are not searchable" now reads: a set's name is searchable only through its visible spots. A set without visible spots is still not searchable.

## Extends

- **ADR 0002:** gating covers spots on their own `visible_after_mission`, their set and their area, with text rules and leak tests on every mission.
- **ADR 0010 and 0018:** area sheets gain the area's visible spots. Points and pins stay rejected, and the map shows no locked count.
- **ADR 0015:** search covers visible spots.

## Consequences

- About 950 spots to research and keep current, in data PRs of 25 to 40 spots (plan in [plans/collectible-spots.md](../plans/collectible-spots.md)). Each spot carries sources and an evidence note, like a POI.
- A spot tick and an item tick share `item_checks`, so ids must stay unique across both; the id-space check enforces it.
- A player's old manual count no longer drives the bar on a complete set. The muted line keeps it in view until their ticks catch up.
- Sets the game counts in something other than spots (card sets count sets of cards) need a ruling in their rollout PR before they can be complete.
