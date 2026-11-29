# 14. Trophy list under More: curated trophies, manual earned ticks, linked progress

Date: 2026-11-29
Status: Accepted. Extends [ADR 0002](0002-spoiler-gating-by-current-mission.md): see Extends.

## Context

Issue #63 asks for the game's trophy list in the app. Research on 2026-11-29 (15 agents with skeptic passes, issue #63; sources PSNProfiles, PowerPyx, VI Field Guide and TrueAchievements) settles the list:

- **Counts:** 55 trophies: 1 Platinum, 2 Gold, 6 Silver and 46 Bronze. One base list, with no DLC, patch or online trophies. The Platinum needs the other 54.
- **Hidden:** 28 are hidden on PSNProfiles. VI Field Guide says 27; the disputed one is Challenging Tank. Under ADR 0008 (latest plausible visibility) it is treated as hidden.
- **Missables:** none. PowerPyx and first-hand Reddit reports agree. One player report of being stuck at 17/18 on Positive Mental Attitude is the demotion trigger, below.
- **Spoilers:** the hidden trophies' names and descriptions name later missions, chapters and characters, so a trophy is as much a spoiler as a mission title.
- **Counters:** the game tracks most counts itself (stunts, range golds, scans and so on). Copying those numbers into the app is a separate feature (#60, collectible counters; [ADR 0016](0016-collectible-counters.md)).

Three layouts were mocked in the design reference (v10, section "Trophy list"):

- **A Trophies screen of its own under More, with a detail page per trophy** (picked).
- **B, a Trophies section on the checklist** (dropped): the checklist is scoped to the next gate, and trophies are whole-game goals.
- **C, trophy tags on checklist rows with no list** (dropped): trophies with nothing linked (story, stunts, races) would have nowhere to show.

## Decision

- **Screen:** `/more/trophies` and `/more/trophies/[id]`, linked from a Trophies row on More. Not on Home or the Map, and no locked counts on the Map (ADR 0010, 0011). A hidden or unknown trophy id gives the generic 404.
- **Sections:** a fixed order: Story, Side jobs, Activities and challenges, Collect and complete. The Platinum is in Collect and complete.
- **Data:** a new curated file `data/curated/trophies.yaml` with one entry per trophy: `id`, `name`, `grade` (Platinum, Gold, Silver or Bronze), `kind` (`story`, `side`, `activity` or `collect`, which are the sections), `requirement` in our own words (the near-copy rule from #75 applies), `visible_after_mission`, `links`, `sources` with access dates and optional `evidence` (background only, never rendered, ADR 0008). `links` lists item and optional-mission ids, resolved by validation. A trophy is not an item: items belong to a gate's checklist, and a trophy is a whole-game goal on no gate's checklist. Curated data only (ADR 0003).
- **Gating (extends ADR 0002):** a trophy's name and requirement show once its `visible_after_mission` is reached.
  - A story trophy's gate is the mission that awards it. A chapter trophy pops when its chapter ends but is named after the next chapter, so its gate is the first main mission of the chapter it names (the latest plausible visibility, ADR 0008): Paradise Lost after `whats-in-the-bag`, Tits Ass Drug Money after `welcome-to-vice-city`, Vice City, Baby! after `ocean-beach`, Top of the World, Ma after `bird-in-the-hand`. Its name then shows no earlier than the chapter title.
  - A strand trophy's gate is the main mission that opens the strand, never the optional mission that awards it.
  - A trophy the game hides that isn't tied to the story is gated where it first becomes earnable, the latest plausible mission (ADR 0008).
  - A trophy the game shows from the start is gated at the prologue, unless its text names something later.
  - Capital Offense is gated after `steal-the-zorrusso-for-randy`.
- **Hidden trophies:** before its gate a trophy is only a count in its section's LockedRow ("N more unlock after {mission}"). A hidden trophy's name is treated like a later mission's title: the text rules (mission titles, item titles, area names and chapter names) extend to trophy names and requirements. Leak tests run every mission as the current one, on the real data and on a fixture with hidden trophies and links.
- **Earned is a manual tick.** The player ticks a trophy when the game awards it. The tick is stored in `item_checks` under the trophy's id: no migration. Ids must be unique across items, optional missions, challenges and trophies, and the uniqueness test covers the shared id space. `isTickable` and the repository's write guard accept a visible trophy id and reject a hidden or unknown one before any write.
- **Linked progress is derived.** "D of N linked done" counts the existing ticks on the trophy's visible linked items and optional missions. Hidden links don't count, and show only as a LockedRow on the detail page ("N more count toward it after {mission}"). A tick on a hidden id counts nowhere.
- **Nothing is ticked automatically.** All linked entries done does not tick the trophy: only the game knows it popped.
- **Counters** (stunts 0/250, WAiNK 0/100 and the like) belong to #60 ([ADR 0016](0016-collectible-counters.md)). This decision stores none.
- **Counts show visible trophies only.** Each section's done/total and the header's "N of M earned so far" count visible trophies, so the 55 total is never shown before every trophy is visible.
- **Grade:** a muted inline tag, not a confidence label (ADR 0008). No confidence labels anywhere. No PlayStation art, trophy icons or other third-party marks.
- **Detail page:** the trophy's requirement, then its visible linked entries as ChecklistRows grouped by category, ticking as on the checklist, then one LockedRow for the hidden links. A checklist row doesn't name its trophy, which keeps the checklist gate-scoped (option C stays dropped).
- **No cutoffs field.** No trophy is missable, so the schema has no `lost_at_mission`. If a missable trophy is confirmed, a field is added then.
- **Demotion trigger:** a first-hand report, confirmed by a second player, that a trophy was lost at a mission. Positive Mental Attitude is the main candidate (any cutoff would be the Chapter 1 balcony session at Tourist Trap). Other triggers: a patch or DLC that adds trophies, PSNProfiles changing the count or hidden flags, or a source showing a story or strand trophy earnable earlier or later than its gate.

## Extends

- **ADR 0002:** gating now covers `trophies.yaml` entries on `visible_after_mission`, with the same locked count and unlock-mission exception, the same text rules (extended to trophy names and requirements) and leak tests on every mission. A trophy's links add a second locked count on its detail page.

## Consequences

- One more curated file to research and keep current. Several gates rest on one source or a best guess (the first-earnable mission of some side and activity trophies); under ADR 0008 they take the latest plausible mission, so the cost of being wrong is a row that appears late, not a spoiler.
- The four chapter trophies are named after the next chapter's title, so they show from that chapter's first mission, one mission after they pop. A player who has just finished a chapter sees its trophy once they start the next one.
- Trophy ticks share a key space with items, optional missions and challenges, so every new id is checked against the other three lists.
- "Earned" can disagree with the game if the player forgets a tick. The app never overrides it and never ticks it for them.
- The source split on Challenging Tank and the best-guess gates are recorded in `evidence`; the app shows no confidence labels.
- Linked progress can only count what the checklist already tracks. Trophies whose goal is a count in the game stay a plain tick until #60.
- Three build PRs follow this one: data and validation, view model and ticks, then the screens (plan in [plans/v4.md](../plans/v4.md), "Trophy list (#63)").
