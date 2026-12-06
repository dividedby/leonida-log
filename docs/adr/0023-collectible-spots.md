# 23. Collectible spots: a set lists where each one is, by area, and counts its ticked spots

Date: 2026-12-03
Status: Accepted (owner grilling 2026-12-03); amended 2026-12-03 after the owner's phone check, and again the same day for a named unit (see the Amendments below). Amends [ADR 0016](0016-collectible-counters.md). Extends [ADR 0002](0002-spoiler-gating-by-current-mission.md), [ADR 0010](0010-map-by-area.md), [ADR 0015](0015-search.md) and [ADR 0018](0018-points-of-interest.md): see Amends and Extends.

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
- **Text rules:** a spot's `location` is renderable text and passes every rule at the spot's gate: the item text and mission-title rule, the chapter-name rule, the area-name rule, the item-title rule, the hidden trophy and hidden POI name rules, and the source-name rule (`sourceNameLeaks`, ADR 0008 note of 2026-12-03). It must not be a near copy of the research run's one-line source summaries (`nearCopies`, `lib/trophy-text.ts`), checked against a test fixture as for mission descriptions (ADR 0022). A spot's `location` (and its set's name) must not match the map's locked wording, `/unlock|locked/i`, because area sheets print it and show no locked count (ADR 0010); `areaSheetLockWords` (`lib/map-text.ts`) checks it, and the map page tests use the same pattern.
- **Near-copy rule per sentence (owner ruling, 2026-12-04, US Central):** a spot line fails near-copy on a run of 4 or more words shared with a source, or on 0.6 content overlap with a single source sentence; overlap with a whole entry or line does not fail it, since a short how-to shares most of its facts with its entry. `spotNearCopies` passes `nearCopies` the option `perSentence`: the run and whole-text-inside checks still read each whole summary line, and the overlap ratio reads each of the line's sentences alone (split after `.`, `!` or `?` and a space, not after an abbreviation such as St., Dr. or No.). Trophy requirements and mission descriptions keep the whole-line ratio. This supersedes the same day's ruling to ignore proper names in the ratio, which was not built. The source-text check against a scratch corpus of the cited entries (docs/plans/collectible-spots.md, "How each data PR runs") uses the same rule.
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

## Amendment (2026-12-03, owner rulings after the phone check)

The owner checked the underwater pilot on an iPhone and approved the code with these changes. They cover the Kenton sets (41 treasures in 7 sets, the plan's step 1) and the underwater set's grouping.

### Sections

- A spot may carry an optional `section`: a short label (non-empty, at most 6 words) naming the set page heading the spot sits under ("Key Lento", "Mile Zero Air Station", "Set 1: Nuestra Señora de La Noche"). Within one set, either every spot has a `section` or none does: a mixed set is a validation error.
- **Text rules:** `section` is renderable text, yielded by `spotTexts` at the spot's own `visible_after_mission`, so every spot text rule covers it (mission, chapter, area, item-title, hidden trophy and POI, source-name and doubt wording). A heading shows from its first visible spot, and every spot carrying the label is read at its own gate, so the earliest one holds the label to the strictest. It is not in the near-copy check. **Search** matches a spot on its `section` as well as its `location` and set name.
- **Set page grouping:** when a set's spots carry a `section`, the page groups by section, each SpotRow showing its area as the muted inline tag where the section's rows differ (the heading is not an area; see Unit and tags); otherwise it groups by area as before, with no tag. A heading appears only while it has a visible spot, so a hidden spot's section label never renders; the leak tests use a distinctive label and check every mission.
- **Group order:** headings come in the order each one's first spot is listed in the set's `spots[]`, for sections and areas alike. Data authors order the spots along the island chain, or by set number. This replaces `areas.yaml` order, which put one-spot counties first.
- A section heading's done/total counts its visible spots, as an area heading's does.

### Counting sets in sections

- A set may carry `counts: sections` (default `spots`: the behaviour above). It is valid only when every spot has a `section`. Kenton counts sets, so 41 treasures in 7 sections complete the Kenton sets. This replaces the `group` field the plan proposed.
- The number of distinct sections must be at most `total` (it replaces the `spots.length` at most `total` check for that set). The set is **complete** when the distinct sections equal `total`. Its found count is the number of sections whose spots are all visible and all ticked: a section with a hidden spot can't count yet. `isSetComplete` and the derived count follow this. The "You had counted N" note and the `setCollectibleCount` rejection work unchanged off `isSetComplete`.
- A set partway through its data PRs stays partial and keeps the manual counter, as before.

### Set page header

- The set page's counter no longer repeats the set name and "N of M found" under the hero: the hero title is the name and its subtitle has the count. A complete set shows only the bar (with its target ticks and targets line); a partial set shows the stepper and bar without the name line. The Collections screen's CounterRow is unchanged, except for the unit a set counted in sections says (see Unit and tags).

### Related collections

- Items and optional missions (not main missions, as with `aliases`) may carry `collections: [set-id, ...]`, each a known set. The item and optional mission detail page (`/checklist/item/[id]`) shows one line under the Area line, "Collections: " and a link per listed set to `/more/collections/{id}`, for those sets that are visible at the current mission and list at least one spot (that is, have a page). Others are left out silently; with none left there is no line. A hidden set's name or id never renders, and the leak tests sweep every mission with a related set that opens later than the entry.
- First use: Search the Dive Sites lists `kenton-sets` and `underwater-discoveries`. Until the Kenton spots land only Underwater discoveries links, which is correct.

### A wreck in two sets

- Six underwater discoveries are also Kenton treasure wrecks. Each set lists its own spot for the wreck, with its own id, so it is two spots with two ticks: each set ticks its own, and ticking one does not tick the other. This settles the plan's open question; a spot listed by two sets would need a schema change.

### Unit and tags, after the re-check

- **Unit (owner ruling, 2026-12-03, iPhone re-check):** every count of a set with `counts: sections` says its unit. The set page hero reads "N of M sets" (not "N of M found"), the Collections screen's CounterRow reads "N of M sets" where it showed "found of total", and the accessible labels that state the count follow ("Kenton sets, 0 of 7 sets"). Sets counted in spots are unchanged ("N of M found" / "N of M"). The section headings keep their done/total of spots, and the hero shows no treasure total, which would count hidden spots.
- **One area-tag rule within a section (owner ruling, same day):** on a sectioned set page a row's tag is its area rolled up to region (a district shows its parent region; a region or county shows itself), not its finest area, so a section no longer mixes "Key Lento" with "Leonida Keys". If every visible row of a section rolls up to the same area, the section shows no tags at all, since its heading already says where. Otherwise each row shows its rolled-up tag. Only visible rows decide, so a tag, or the lack of one, can't hint at a hidden spot. Set pages grouped by area still show no tags; area sheets and search keep the finest area tag.

### Evidence ruling

- A spot's `location` and `section` may rest on one tier-A source plus one other non-AI guide (owner ruling, 2026-12-03). The 0008 note of the same date records it with the evidence rules.
- **A landmark no tier-A source names (owner ruling, 2026-12-03):** where the tier-A guides place a spot only as "around the Keys" and at least two other guides agree on its nearest key or landmark, the spot takes that landmark for its `section` and `location`, with `evidence.basis: best-guess` and a note naming the agreeing guides (background only, never shown). A wrong key costs the player a short swim. Where they don't agree, the spot goes in a last section, "Elsewhere around the Keys".

## Amendment (2026-12-03, owner ruling: a set names its unit; meditation spots)

- **Named unit:** a set may carry `unit`, what its count is called: one or two lowercase words ("meditations"). Every count the set shows says it after the figures ("0 of 18 meditations": the set page hero, the Collections CounterRow and the accessible labels), in place of "found" and "sets". With no `unit` the defaults above stand: "sets" for `counts: sections`, none for a set counted in spots. `unit` is renderable text and passes the same rules as the set's `name`.
- **Meditation spots count meditations, not places.** The game counts 18 meditations, one per character at each place, so the set counts spots: `total: 18`, 18 spots (the balcony and the summit one each, eight places two each), grouped in 10 sections by place, with `unit: meditations`. It does not take `counts: sections`; the plan's sections reading for this set (10 places) is replaced. The 15-for-100% and 18-for-trophy figures stay as spot counts.
