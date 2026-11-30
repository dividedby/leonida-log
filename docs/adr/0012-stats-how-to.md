# 12. Stats how-to on /stats: rules, training places and Fitness challenges

Date: 2026-11-29
Status: Accepted. Extends [ADR 0002](0002-spoiler-gating-by-current-mission.md) and [ADR 0009](0009-stats-set-by-hand.md): see Extends. Amended 2026-11-29 by [ADR 0018](0018-points-of-interest.md): Training places move from `training.yaml` to `pois.yaml` as `kind: training`, and Where to train is unchanged on screen.

## Context

Issue #61 asks for a how-to on Stats: how each stat rises, where to train, and what the game's Fitness challenges ask. ADR 0009 left `/stats` as two cards of StatRings and one Tip chip, with "no how-to links: no curated source backs one". Research on 2026-11-29 (20 agents, issue #61) now backs one:

- **Rules:** Strength rises from weights, Cardio from cardio kit and outdoor exercise, Focus from range challenges. Focus never slips (IGN, VI Field Guide); Strength and Cardio can.
- **Places:** nine gyms and outdoor gyms with fees, from PowerPyx and Game8 (two sources; only PowerPyx was rechecked, Game8 answered 403), with gta.wiki as a third source for most fees. Memberships are paid once and shared by both characters (Shacknews, a first-hand report); gains stay per character.
- **Fitness challenges:** the game lists ten under Progress > Challenges (PowerPyx and VI Field Guide, word for word, so possible copies of the in-game text; Reddit first-hand reports for three). No Fitness challenge is required by a trophy or by 100%, and none can be missed.

Not every how-to belongs in a checklist. An item belongs to a gate's checklist; a gym or a rule has no gate. The content also names areas, so it can leak: a gym's area name, or a gym that only exists after a late mission.

Three layouts were mocked in the design reference (v8, section "Stats how-to"): one page, a guide card per stat, and its own screen. A guide card per stat repeats most places, since gyms train both Strength and Cardio, and the page runs long. Its own screen (`/stats/how-to`) costs a tap and a route for content that fits under the cards.

## Decision

- **One page, three sections** under the two stat cards on `/stats`: How stats rise, Where to train, Fitness challenges. No new route, all server-rendered, reusing ChecklistRow, CategoryHeader and LockedRow. The cards stay on top, so setting a level is still one tap.
- **How stats rise:** one curated line per stat (a Stat rule). The Focus rule says Focus never slips; it replaces the Tip chip.
- **Where to train:** gyms, outdoor gyms, ranges and the Rodgers Ranch loop (Market Range Beginner, quit, restart), each a Training place with its area, stat and fee. The motel pool weights and Jason's deck stay checklist items; they also show as places with their `lost_at_mission`, so the place row shows the same countdown.
- **Fitness challenges:** the game's ten, as Fitness challenges, tickable. Golf and range golds stay out: they aren't in the Fitness category, and the range shows as a place.
- **Data:** a new curated file `data/curated/training.yaml` with `rules`, `places` and `challenges`, validated with zod like the rest. They are not items: items belong to a gate's checklist and these have no gate. Every entry carries `visible_after_mission` (ADR 0002); every place and challenge cites sources (ADR 0003); an entry may have an `area` and `evidence`.
- **Gating (extends ADR 0002):** an entry shows when its `visible_after_mission` is at or before the current mission and its `area`, if set, is visible. Hidden entries show only as a LockedRow per section, with a count and the earliest unlock mission (the unlock-mission exception). The item text rule (`lib/item-text.ts`) and the area-name rule are extended to `training.yaml` text. Leak tests run every mission as the current one, on the real data and on a fixture.
- **Ticks:** challenge ticks reuse `item_checks`, keyed by the challenge id. No migration. Ids must be unique across items, optional missions and challenges, and a test enforces it. `isTickable` covers visible challenges, so the write-side guard holds.
- **Not on the Map or Home.** ADR 0010 and 0011 keep locked counts off the Map and the Map shows checklist rows only. Training places and challenges are not checklist rows. Home is unchanged.
- **Confidence:** no labels (ADR 0008). Where sources split a fee, the higher one shows, so the player brings enough (Zenith: $900 against $750); the split goes in `evidence`.
- **Characters:** a membership is paid once and shared by Jason and Lucia. Gains are per character. The two Regime challenges need both characters at level 4.
- **Gym gates:** no source names the mission a gym opens after; players report using Vice City gyms early. Under ADR 0008 (latest plausible) a place takes the latest plausible mission, recorded in `evidence`.

## Extends

- **ADR 0002:** gating now covers `training.yaml` entries on both the mission and the area, with the same locked-count and unlock-mission exception, the same text rules and leak tests.
- **ADR 0009:** Stats gets curated content. The line "Stats are not spoiler-gated" in docs/design.md changes: the stat levels aren't gated, the how-to is. The levels are still set by hand, with no workout log, and the Tip chip is replaced by the Focus rule line.

## Consequences

- Stats is no longer all user data: it reads curated content, so it needs the leak tests and text rules every other curated screen has.
- One more curated file to research and keep current. Fees and Focus gains are the soft spots (some players report range runs giving no Focus for Jason since the 23 November patch); `evidence` records the doubt and the app shows no confidence labels.
- Gyms are shown once discovered on the map, but sources give no mission, so early guesses can hide a place longer than needed. The cost of being late is a missing row, not a spoiler.
- Challenge ticks share a key space with items and missions, so every new id is checked against the other two lists.
- The Stats page grows by up to three sections; the cards stay first and the sections follow in a fixed order.
