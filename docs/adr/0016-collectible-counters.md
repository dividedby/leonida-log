# 16. Collectible counters: a Collections screen under More, curated sets, a stored found count

Date: 2026-11-29
Status: Accepted. Extends [ADR 0002](0002-spoiler-gating-by-current-mission.md): see Extends. Amended 2026-12-03 by [ADR 0023](0023-collectible-spots.md): a complete set's count is its ticked visible spots, a write to it is rejected, and a set's name is searchable through its visible spots.

## Context

Issue #60 asks for the game's collectible counts in the app. ADR 0014 left them out ("Counters belong to #60") and kept trophies a plain tick. The game counts most collectibles itself on its Progress screens (trading cards, WAiNK locations, stunt jumps and so on). The player wants to copy that number across while playing, and to see how far each set is from 100% and from its trophy.

A counter is a different shape from a checklist item. An item is ticked once and belongs to a gate. A set has a total and a running count, and it is a whole-game goal on no gate's checklist, as a trophy is.

Three placements were mocked in the design reference (v15, all three options, light and dark at 375px; v16, the chosen one):

- **A, a Collections screen under More** (picked): a NavRow on More opens a screen of CounterRows, grouped as the game's own Progress screens group them. Like Trophies it gets its own screen and keeps the checklist tick-only.
- **B, counters at the top of the checklist's Collectibles category** (dropped): the category's done/total would mix ticks and sets, and a stepper row next to ChecklistRows crowds 375px.
- **C, a Collections card on Stats** (dropped): Stats is about character levels, and the card pushes the how-to panel down.

## Decision

- **Placement:** `/more/collections`, linked from a Collections NavRow on More under Trophies. Not on Home or the Map, and the Map carries no set counts (ADR 0010, 0011). The TabBar stays at five tabs.
- **Which sets:** every set the game counts on its Progress screens, where our sources give a total, gets a counter. Small or missable sets (the 1010 murals, the motel cards) stay checklist items: a missable set needs a cutoff, which only an item carries. The exact list is decided in the data step, with sources.
- **Data:** a new curated file `data/curated/collectibles.yaml`, `sets[]`, each with:
  - `id` (a slug), `name`, `group` (`collections`, `exploration`, `activities` or `discovery`, which are the screen's groups in order) and `total` (an integer of at least 1).
  - `completion_target`: the figure the game calls 100% when it is below the total. Omitted when it equals the total.
  - `trophy` and `trophy_target`: an optional trophy id and the count that earns it, both or neither.
  - `visible_after_mission` (required), an optional `area`, `sources[]` (at least one) and `evidence` (background only, never rendered, ADR 0008; stripped on load like a training place's). Every set carries an `evidence` note, enforced by a test on the raw YAML.
  - No confidence labels (ADR 0008). Curated data only (ADR 0003).
- **Validation (cross-file):**
  - Set ids are unique, and share the id space with items, optional and main missions, challenges and trophies (counts live in `collectible_counts`, not `item_checks`, but ids stay unambiguous across `isTickable` and `isSetCountable`, so an id never names two things).
  - `visible_after_mission` is a known main mission. An `area` is known and visible no later than the set.
  - `trophy` and `trophy_target` come together, and the trophy exists.
  - `1 <= completion_target < total`, and `trophy_target <= total`.
- **Text rules:** a set's `name` follows the existing text rules: no later mission title (the item text rule, the mission title rule, the area-name rule and the chapter-name rule, with the name taken at the set's gate). One new rule: a name may not contain the name of a trophy that is hidden at the set's gate.
- **Gating (extends ADR 0002):**
  - A set has the training gate shape: visible when its `visible_after_mission` is at or before the current mission and its `area`, if set, is visible. The count of hidden sets and their unlock mission reuse `trainingLocked` and `lockedRow`.
  - A hidden set is never named. Each group with hidden sets ends in one LockedRow, "N more sets unlock after {mission}", the count and the earliest unlock mission for that group only. A group with no visible and no hidden sets is left out.
  - A set's trophy name and target show only when that trophy is visible (`isTrophyVisible`, ADR 0014). Otherwise the row carries no trophy text at all.
  - Counts show visible sets only: "N of M sets at 100%" counts visible sets, so the total number of sets is not shown before every set is visible.
  - Nothing on the Map or Home (ADR 0010, 0011). No confidence labels (ADR 0008).
  - **Unknown unlock point:** where no source ties a set to a mission, it takes the latest plausible mission (ADR 0008), and its `evidence` says why. Most unlock points are unconfirmed at decision time. A wrong early gate is a spoiler no test can catch, so the evidence note is required and the late guess is the default.
- **Counter semantics:**
  - **At 100%:** found is at or above `completion_target`, or `total` when the set has none.
  - The display clamps `found` to the curated total, so a later data fix that lowers a total can't show "112 of 108".
  - The bar shows a 100% tick and a trophy tick only when the tick falls short of the total.
  - A count on a set that is hidden again (the player moved their story position back) is kept but counts nowhere: the view ignores it, and a write to it is rejected, as ADR 0014 does for ticks on a hidden id.
- **Storage (a DB change, expand only):**
  - Table `collectible_counts`: `set_id` text primary key, `found` integer not null, `updated_at` integer not null (the schema's `timestamp()` helper), with `CHECK (found >= 0)` named `collectible_counts_found`. There is no user key, like `item_checks` and `stat_levels`.
  - The upper bound (`found <= total`) is enforced in the repository only. Totals live in the YAML, and tightening a CHECK in SQLite is a table rebuild, which is a contract step. The integer check is in the repository too, as for stat levels.
  - Migration `0003_collectible_counts`: one `CREATE TABLE`, so it is expand-only and has nothing to contract later. The build confirms the generated SQL is a single `CREATE TABLE` and that the journal entry's `when` is later than 0002's, since the migrator applies only newer entries.
  - **Why a rollback is safe:** the deploy script pulls the new image, snapshots the database, migrates with the new image while the old release is still serving, then starts the new release. The previous release never reads the table and its health check is `select 1`, so a failed deploy that rolls back the image leaves an unused table behind and nothing else (CLAUDE.md: a failed deploy rolls back the image, not the database).
- **Write path:**
  - A server action `setCollectibleCount` (`app/more/collections/actions.ts`) takes a set id and a target value, never a delta, so a double tap can't drift (as `setStatLevel`).
  - The value is parsed strictly, `^(0|[1-9]\d{0,4})$`, so an empty field is rejected rather than read as 0. Then, in order: a story position exists, the set is countable (visible at the current mission), and the value is at most the total. Any failure throws the same generic `Invalid request` before any write, so a hidden id, an unknown id and a bad value can't be told apart.
  - The write is an upsert, including 0, so a repeated submit is idempotent. It revalidates `/more/collections` and `/more` only.
  - The CounterRow keeps the no-client-JS stepper: − and + are 44px buttons that each submit a target value, and tapping the number opens a `<details>` with a number field and Save for big jumps.
  - A stale form after a data fix lowered a total gets the generic error. Accepted.
- **Search:** sets are not searchable, so a set can't be found by text. The search no-oracle fixture (`withoutHidden`) still removes hidden sets, and the leak queries gain every hidden set's name and id (hyphenated and spaced), so adding sets to search later starts from tests that already cover them.
- **Other ADRs:** ADR 0014 (a trophy's name shows only when visible), ADR 0008 (no confidence labels, latest plausible visibility), ADR 0003 (curated text only), ADR 0010 and 0011 (no locked counts beside the map).

## Extends

- **ADR 0002:** gating now covers `collectibles.yaml` entries on `visible_after_mission` (and `area`), with the same locked count and unlock-mission exception, the same text rules (extended to set names, plus the hidden-trophy-name rule) and leak tests on every mission. A stored count adds one more thing the view must ignore when the set is hidden.

## Consequences

- One more curated file to research and keep current. Most unlock points are unconfirmed, so under ADR 0008 they take the latest plausible mission: the cost of being wrong is a row that appears late. A wrong early gate would be a spoiler, which is why every set carries an `evidence` note.
- A new table and migration, expand-only. The previous release ignores it, so a rollback is safe and there is nothing to contract.
- A set's id shares a key space with items, missions, challenges and trophies, so every new id is checked against the other lists.
- "Found" can disagree with the game if the player forgets to update it. The app never overrides it and never counts anything automatically.
- A set with a trophy does not tick that trophy. Trophies stay a manual tick (ADR 0014). Showing a set's progress on a trophy's detail page, and search over sets, are left for later.
- Three build PRs follow this one: schema and data, view model and write, then the screen (plan in [plans/v4.md](../plans/v4.md), "Collectible counters (#60)").
