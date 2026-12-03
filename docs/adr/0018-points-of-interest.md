# 18. Points of interest: one curated place file, placed by area, discovery spots marked found

Date: 2026-11-29
Status: Accepted. Extends [ADR 0002](0002-spoiler-gating-by-current-mission.md), [ADR 0010](0010-map-by-area.md) and [ADR 0012](0012-stats-how-to.md): see Extends. Amended 2026-12-02 by [ADR 0020](0020-search-aliases-and-misses.md): "Not searchable in v6" is lifted, so visible POIs are searchable by name, `aliases` and `description`, and `pois.yaml` gains optional `aliases`. POIs still have no detail page. Extended 2026-12-03 by [ADR 0023](0023-collectible-spots.md): collectible spots, like points of interest, are gated by mission and area, and area sheets list them; pins stay rejected.

## Context

ADR 0010 kept points of interest (gyms, stores) out of the Map, and every plan since has listed them under "Later". Collectibles shipped as counters (ADR 0016), so POIs are the last part of that line. Today the only place data is `training.yaml`'s `places[]` (gyms, outdoor gyms, a range loop and two home spots), shown under Where to train on Stats. Shops appear only inside items' free-text `location` ("Chuck's Tackle & Shot").

The owner settled the design in a grilling round on 2026-11-29. A player wants two things from places: where to find a service they come back to (a gym, a shop, a safehouse), and which one-time sights they have found (landmarks, easter eggs, viewpoints).

## Decision

- **A POI is a place; an item is a task.** A task can point at a place. Gyms and shops are not stored twice: "Train Strength at a gym" stays an item and can reference a POI.
- **Kinds.** Each POI has one `kind`, in two families:
  - **Service:** `training` (the current Training places: gyms, outdoor gyms, ranges, loops, home spots), `shop` (with a `subtype`: clothing, weapons, vehicle mods or other), `safehouse`, `service` (hospital, police station, repair) and `activity` (a side activity at a fixed place: bowling, races, minigames).
  - **Discovery:** `landmark`, `easter-egg` and `viewpoint`.
- **One file.** A new curated file `data/curated/pois.yaml`, `pois[]`, replaces `training.yaml`'s `places[]` (rules and challenges stay where they are). Each POI has:
  - `id` (a slug), `name`, `kind`, a `subtype` (shops only, required there: one of `clothing`, `weapons`, `vehicle-mods` or `other`, a fixed list), `area` (required, a known area slug), `visible_after_mission` (required), an optional `lost_at_mission`, `sources[]` (at least one) and `evidence` (background only, ADR 0008, stripped on load). Every POI carries an `evidence` note, enforced on the raw YAML, as for collectible sets.
  - `training` POIs keep their `stats[]` and `fee`. Other kinds may carry an optional `fee`.
  - An optional `description` (one line, the app's own words). It is the text the tap-to-reveal spoiler bar covers on an easter egg.
  - No coordinates. No confidence labels (ADR 0008). Curated data only (ADR 0003).
- **Placed by area only (ADR 0010 stands).** POIs have an `area` and no x/y and are never pins. A to-scale map with pins would supersede ADR 0010 and is an Idea Inbox row, not v6.
- **Sources.** A POI ships on one tier A source or two tier B sources (`docs/sources.md`). MetaForge (C) gives leads only, and tier X never counts on its own. A place with less evidence stays out of the file until research confirms it.
- **Items point at POIs.** An item gains an optional `poi` (a POI id). The item takes its area from the POI, so setting both `poi` and `area` is a validation error. An item may not be visible before the POI it points at. Free-text `location` stays for detail ("the bench by the pier").
- **Ids.** POI ids join the shared id space with items, optional and main missions, challenges, trophies and collectible sets. Training places' ids were their own namespace while places were never ticked. Discovery POIs are marked found, so every POI id is now checked against every other list.
- **Validation (cross-file):** ids are unique across all of the above. `kind` is known, and `subtype` is required on shops and appears nowhere else. `area` is a known area, visible no later than the POI. `visible_after_mission` and `lost_at_mission` are known main missions, in order. `stats[]` and `fee` are required on `training`. An item's `poi` exists, the item has no `area` of its own, and the item's `visible_after_mission` is at or after the POI's.
- **Text rules:** a POI's `name` and `description` follow the existing text rules at the POI's gate: no later mission title, chapter name, area name or hidden trophy name, and no hidden item title. An item's text may not name a POI that is hidden at the item's gate.
- **Gating (extends ADR 0002):**
  - A POI has the training gate shape: visible when its `visible_after_mission` is at or before the current mission and its `area` is visible. A POI with a `lost_at_mission` shows the same countdown and "Soon lost" chips as a Training place today.
  - On the Places screen a hidden POI is never named. Each kind section with hidden POIs ends in one LockedRow ("N more unlock after {mission}"), with that section's count and earliest unlock mission only.
  - On the Map, an area sheet lists the visible POIs in that area and shows no locked count (ADR 0010: a count by area would say where future content is). Region badges don't count POIs. They stay a to-do count of checklist rows.
  - Counts show visible POIs only. "N of M found" counts visible discovery POIs, so the total isn't shown early.
- **Tap to reveal (easter eggs).** A visible, unfound easter egg's name and description are hidden behind a spoiler bar until tapped (design reference v19; a blur was mocked and dropped). A plain `<details>`/`<summary>` does it, with no client JS, and the tap isn't stored. Marking the POI found shows the name for good. With spoiler mode `open`, nothing is hidden. Spoiler mode has no control yet, so this can't happen today. The text is in the HTML once the POI's gate is reached, so the spoiler bar is a courtesy against an unwanted surprise, not a spoiler gate. The mission gate stays the only gate, and it is tested.
- **Found (discovery POIs only).** A player can mark a visible discovery POI found. Service POIs store nothing. A purchase that matters (a safehouse) is a checklist item that points at the POI.
  - **Storage (a DB change, expand only):** table `poi_visits`, `poi_id` text primary key and `found_at` integer not null (the schema's `timestamp()` helper), with no user key, like `item_checks`. Migration `0004_poi_visits` is a single `CREATE TABLE`. The previous release never reads it, so a failed deploy that rolls back the image leaves an unused table and nothing else. There's nothing to contract later.
  - **Write path:** a server action `setPoiFound` takes an id and the target state (found or not, never a toggle), so a double tap can't flip it back. It checks, in order, that a story position exists and that the POI exists, is a discovery kind, and is visible. Any failure throws the same generic `Invalid request` before any write, as for ticks and counts. Unmarking deletes the row.
  - A found mark on a POI that is hidden again (the story position moved back) is kept but counts nowhere, and a write to it is rejected (ADR 0014, ADR 0016).
- **Surfaces:**
  - **Places** at `/more/places`, from a Places NavRow on More. Discovery shows a "N of M found" subtitle. The screen has a section per kind, in the order above, each with a CategoryHeader. Discovery sections show a done/total.
  - **Map area sheets** gain a Places section after the rows: visible POIs in that area and its districts. Discovery POIs can be marked found there too.
  - **Stats** Where to train becomes the `training` POIs, read from `pois.yaml`. It looks and behaves as it does today.
  - Not on Home. Not searchable in v6, as collectible sets aren't (ADR 0016). The search no-oracle fixture still removes hidden POIs, and the leak queries gain every hidden POI's name and id, so adding POIs to search later starts from tests that already cover them.
- **Design first.** The Places screen, the area sheet's Places section, the discovery row with its found control and the easter-egg spoiler bar are mocked in the design reference and picked by the owner before any UI build. Component names follow the reference.
- **Other ADRs:** ADR 0008 (no confidence labels, latest plausible visibility), ADR 0003 (curated text only), ADR 0014 and 0016 (a mark on a hidden id is kept and counts nowhere).

## Extends

- **ADR 0002:** gating now covers `pois.yaml` on `visible_after_mission` and `area`, with a LockedRow count per kind on the Places screen, the same text rules extended to POI names and descriptions, and leak tests on every mission. A stored found mark is one more thing the view ignores when its POI is hidden.
- **ADR 0010:** area sheets gain the area's visible POIs. Points (x/y) and pins stay rejected, and the map still shows no locked counts.
- **ADR 0012:** Training places move from `training.yaml` to `pois.yaml` as `kind: training`. Where to train is unchanged on screen.

## Consequences

- One more curated file to research and keep current, and many POIs at launch will have no source tying them to a mission. Under ADR 0008 they take the latest plausible mission and say why in `evidence`, so the cost of a wrong guess is a place that shows up late.
- Moving `places[]` into `pois.yaml` touches the Stats view model and its leak tests. It's a data move with no screen change, done in the data PR.
- POI ids join the shared id space, so the existing training place ids are checked against every list when they move.
- A new table and an expand-only migration. A rollback is safe.
- Easter-egg text is readable in the page source after its gate. Accepted: the gate is the guarantee, and the spoiler bar is a courtesy.
- Pins, a to-scale map, search over POIs and a found mark on service POIs are left for later.
- Build PRs follow this one (plan in [plans/v6.md](../plans/v6.md)). Release 0.5.0 bundles them with the unreleased #115 and #116.
