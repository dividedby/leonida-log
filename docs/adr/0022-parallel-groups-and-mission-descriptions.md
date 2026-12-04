# 22. Parallel mission groups and mission descriptions in the picker

Date: 2026-12-02
Status: Accepted (owner sign-off 2026-12-02). Extends [ADR 0002](0002-spoiler-gating-by-current-mission.md) (sixth amendment).

## Context

The story position picker lists every mission title in the opened chapter (ADR 0002, fifth amendment). Testing it, the owner asked for two things:

- **Descriptions:** a short line about the selected mission, so a player can tell which mission they are on without remembering its title.
- **Missions out of order:** some main missions open together and can be played in either order. The owner was on Unwanted Attention after finishing Pipework. Gating needs one linear position, so the picker has to say which mission to pick.

Research (2026-12-02):

- Game8 JP says Buck Me and Clean Up After Donnie both need Coming Home, and Down to Earth needs both.
- Game8 JP also says Clear Skies and Day Release both need Down to Earth, and Swamped needs both.
- Guides disagree on the order of Gear Up, Just a Scratch, Lab Fees, Unwanted Attention and Pipework (VI Field Guide and KeenGamer, PowerPyx, GameWith and Game8 JP, and gtabase each give a different order). Game8 JP names a prerequisite only for Gear Up and Lab Fees (Gone Fishing), and the owner played two of them out of list order.
- No group was found in Chapters 2 to 5. None of the three groups contains a gate.

## Decision

### Parallel groups

- **Field:** an optional `parallel_group` (a slug) on main missions. Members of a group are consecutive in list order and in one chapter. There are at least two members, and none is a gate. Optional missions reject the field. The group slug is background data: it is never rendered and never reaches a URL, hidden field or client payload.
- **Chapter 1 groups:** `keys-odd-jobs` (Gear Up, Just a Scratch, Lab Fees, Unwanted Attention, Pipework; best-guess), `after-coming-home` (Buck Me, Clean Up After Donnie; explicit-source) and `after-down-to-earth` (Clear Skies, Day Release; explicit-source).
- **Gating stays linear.** In a group, the player picks the **first mission in the group they haven't finished** (owner ruling). Every mission before it is then done, so nothing past the player's real position shows. The cost is that content from a group mission the player has already played, later in the list, stays hidden until they mark through it, and Mark done steps through that mission again. A wrong "you're further back" costs the player little; a wrong "you're further on" leaks (ADR 0008's tie-break).
- **Cutoffs inside a group** (`closes_at`, `lost_at_mission` on a non-first member) would count down on a mission the player may already have played. Such a cutoff must sit on the group's first member, or on the mission right after the entry's own `visible_after_mission` (or opens-after anchor) when that mission is a group member: "before your next story mission" holds in any order. A data test enforces this. No current value moves: Moreland's half-price cutoff (`just-a-scratch`, right after its `gear-up` visibility) is the second case.
- **Picker:** a group's rows sit together under an "Any order" label with one line telling the player to pick the first one they haven't finished. Numbers and order are unchanged.

### Mission descriptions

- **Field:** an optional `description` on main missions (optional missions keep `note`). It gives the setup and goal only, in our own words: who gives the mission, where it starts and its main objective. It never says how the mission ends, who dies or betrays whom, any twist, or anything about later missions.
- **Shown** in the picker's confirm card for the selected row, inside the opened chapter, and (ADR 0020, amended 2026-12-04) on a search result row once the mission is reached. No other screen renders it.
- **Safe from the chapter's start (owner ruling):** the picker shows any chapter's titles to anyone who opens it, so a description must be safe to read from anywhere in the game, short of what the chapter's own title list already shows. Its text may name:
  - main mission titles in its own chapter at or before itself, and no others;
  - no chapter name;
  - only areas, items, optional missions, POIs, trophies and collectible sets visible at the first mission.
    It must also not imply a death, arrest, injury or absence that its own setup follows from (Don Gone, Home Sweet Home and Discharge Time are cut down to giver and goal). That part is a hand review; the name rules are tests.
- **Near-copy rule:** a description must not be a near copy of the research run's one-line source summaries, by the trophy requirement rule (`lib/trophy-text.ts`), checked against a test fixture (`lib/test-fixtures/mission-descriptions.ts`). At most 20 words.
- Chapter 1's descriptions ship with the field. Later chapters follow in data-only PRs.

## Consequences

- `lib/gates.ts` still returns no titles except through `missionTitle` and `missionsInChapter`. `missionsInChapter` also carries the description and the group's position, but never its slug.
- `lib/picker.test.ts` fails if a description shows for any row but the selected one, outside its own chapter, or when no mission is selected, for every chapter and selection of the real data.
- A wrong group is cheap: it adds an "Any order" label and, under first-unfinished picking, can't leak.
- The near-copy fixture grows with each chapter's descriptions.
