# 2. Spoiler gating by current mission

Date: 2026-11-25
Status: Accepted. Extended 2026-11-27 by [ADR 0010](0010-map-by-area.md): areas are gated like missions. Extended 2026-11-29 by [ADR 0012](0012-stats-how-to.md): the Stats how-to is gated like items. Extended 2026-11-29 by [ADR 0014](0014-trophy-list.md): trophies are gated like mission titles, with their linked entries counted on the detail page. Extended 2026-11-29 by [ADR 0015](0015-search.md): search runs only over visible items, opened optional missions and reached areas, so it is never an oracle for hidden ones. Extended 2026-11-29 by [ADR 0016](0016-collectible-counters.md): collectible sets are gated like training entries, as a LockedRow count per group, and a count kept on a set that is hidden again counts nowhere. Extended 2026-11-29 by [ADR 0018](0018-points-of-interest.md): points of interest are gated like training entries, as a LockedRow count per kind on Places and no count on the Map, and a found mark on a POI that is hidden again counts nowhere. Extended 2026-11-30 by [ADR 0019](0019-romance-and-criminal-profile.md): the Romance and Criminal profile entries are gated on `visible_after_mission`, and the Romance stakes block has its own later gate. Extended 2026-12-02 by [ADR 0020](0020-search-aliases-and-misses.md): aliases are visible only with their entry under the same text rules, search covers visible POIs, and the zero-result log is write-only from the player's side. Extended 2026-12-02 by [ADR 0021](0021-owned-editions.md): entries that need an edition the player does not own are removed from the data every screen reads, before the mission gate; ownership hides and never reveals. Amended 2026-12-02 (owner ruling): the picker lists every mission title in the chapter the user opens (fifth amendment). Extended 2026-12-02 by [ADR 0022](0022-parallel-groups-and-mission-descriptions.md): parallel groups and picker descriptions. Extended 2026-12-03 by [ADR 0023](0023-collectible-spots.md): collectible spots are gated on their own mission, their set and their area, with text rules and leak tests on every mission. Amended 2026-12-20 (owner decision): a mission's `title_words` are banned in curated text before the mission shows, like its title.

## Context

Launch-week guides mix late-game spoilers into early tips. The guide must never show anything past where the player is.

## Decision

All content is keyed to the ordered mission list. The user's current mission is the only gate input: the mission they are on (reached, not completed). An item renders only when `visible_after_mission` is at or before the current mission; otherwise it counts as a locked item and shows only as a count ("4 more unlock after Day Release"). Missions past the current one are never named, except the exceptions below. Gating lives in pure functions in `lib/gates.ts`, written test-first.

Naming exceptions (added 2026-11-25):

- **Unlock mission:** the locked-item row names the mission that unlocks the earliest locked item for that gate ("4 more unlock after Day Release"). Only the title is shown; the items' content stays hidden.
- **Next gate:** the exit sign names the next point of no return before it is reached ("EXIT 20 · Tourist Trap"). Gate mission titles are nameable; what happens in them is not.

Item text rule (amended 2026-11-26):

- An item's text (`title`, `how_to`, `location`) may not name any mission after the item's own `visible_after_mission`, except the title of the gate the item belongs to. This replaces the earlier looser check (no mission after the gate).
- Earlier cutoffs (a mission that closes an optional job before the gate) are carried only by `lost_at_mission`, never by name in text. The app shows "Closes in N missions" and "Do this before your next story mission" from `lost_at_mission`.
- Honest Abe, Pay Abe's Fee and Unfinished Business are off-list objective titles and stay banned in all item text. "Pay Abe's Fee" is used by both a Chapter 4 ($75,000) and a Chapter 5 ($150,000) BuckMe step (amended 2026-11-29).
- Item titles (amended 2026-11-28): no renderable curated text names an item's title before that item is visible. The text is matched whole-word and case-insensitively (the same normalisation as the area rule), at the earliest mission it can show: item `title`, `how_to` and `location` at the item's `visible_after_mission`, optional `title` and `note` at the opens-after anchor, chapter names at the chapter's first mission, and main mission titles and gate `lost` entries at the first mission. An item may name itself. Item titles must be unique and at least 3 words or 8 characters, so the match can't hit unrelated text. Enforced by `lib/item-text.ts` (tested in `lib/item-text.test.ts`) through `lib/curated.data.test.ts`.
- Enforced by `lib/curated.data.test.ts`.

Optional missions (second amendment, 2026-11-26):

- Optional missions (any kind other than `main`) open after an anchor and close at a main mission or never. An optional's title and note show from its anchor on, and may not name a main mission after the anchor except the title of the gate it is bound to. Item text may not name an optional's title before the item's `visible_after_mission`.
- Cutoffs show as a countdown ("Closes in N missions", "Do this before your next story mission"), computed from the current mission, never by naming the closing mission. A gate's `lost` list shows the same way, as a countdown to the gate, so no `lost` entry names a mission.
- The current mission is always a main mission. Optional missions never enter the picker or the order.
- `lockedSummary` counts optional missions that haven't opened yet; its unlock mission is the optional's anchor (a main mission), never the optional itself.
- Enforced by `lib/curated.data.test.ts`.

Picker addressing (third amendment, 2026-11-27):

- The picker addresses chapters and missions by number only: the chapter's `order` and the mission's global `order`. Mission and chapter slugs are kebab-cased titles, so a slug in a URL, hidden field or client payload would name the mission. The server action maps the submitted order to a slug (`missionFromOrder`). The confirm card's two buttons both post that order: "I'm on this mission" saves it, "Completed" saves the next main mission, mapped server-side (`missionAfterOrder`), so the next mission's slug and title never reach the client. The original rule showed a title only for the selected mission; the fifth amendment (2026-12-02) replaces that with every title in the opened chapter.
- Home's "Mission N of M" is chapter-relative (the mission's number in its chapter, the chapter's mission count). The current mission's chapter and title are reached, so they show.
- Enforced by `lib/picker.test.ts` and `lib/home.test.ts`, which run every mission as the current one against the real curated data and fail if any main mission title outside the opened chapter, any slug, an unopened optional or an unreached chapter name appears.

Checklist, detail and done pages (fourth amendment, 2026-11-27):

- The item detail route is `/checklist/item/[id]`, addressed by item id or an optional mission's slug. A URL can name a mission only through an opened optional's slug (its title is nameable from its anchor on); every other id is an item id. `itemDetail` returns null unless `isTickable` allows the id, so a hidden item, an unopened optional and an unknown id all give the same 404 with no content and no oracle for what exists. The page title stays the app default and the 404 body is the framework's generic one.
- A detail sheet shows curated fields only (title, category, `how_to`, `location`, `note`, character, source titles and links), never `verified`, `evidence` or scraped data. Source titles and links are curated from outside and can name missions the item text may not ("IGN: Feng Shui walkthrough"), so a source whose title or link names a main mission after the current one is withheld; the entry's own gate (an item's `before_gate`, an optional's bound gate) may be named, as in its text. Since 2026-11-27 a source naming an optional mission that hasn't opened at the current mission is withheld too (matched like main missions: title or link; an optional's own detail only exists once it has opened, so it may name itself).
- Names allowed on each page: the checklist names the next gate (header), the locked row's unlock mission, opened optional missions and visible items; `/done` names only the current mission (reached). A gate's `lost` entries show on `/done` for the current gate and on the checklist only while the gate is ahead, as a countdown.
- Marking a mission done posts the current mission's global order, never a slug, and moves exactly one mission; a stale or repeated form is a no-op. Crossing a gate needs the `/done` confirmation.
- Enforced by `lib/checklist.test.ts` and `lib/done.test.ts`, which run every mission as the current one against the real curated data and fail if a later main mission title, an unopened optional or an unreached chapter name appears.

Picker titles (fifth amendment, 2026-12-02, owner ruling):

- Why: users don't know their mission number, so a list of "Mission 1, Mission 2…" doesn't help them find where they are. The picker now lists every mission's number and title in the chapter the user opens.
- Still hidden: chapter names stay "Chapter N" until reached (the chapter step lists no mission title at all); the titles of every other chapter's missions never appear, whichever chapter is opened or selected; optional missions never enter the picker; no slug appears in a URL, hidden field or client payload. URLs, hidden fields and the action stay order-only (`?chapter=<n>&mission=<global order>`, `missionFromOrder`).
- A user who opens a chapter past the one they have reached sees that chapter's mission titles. That is the deliberate cost of the ruling; the chapter's name stays hidden and nothing else changes in the spoiler model.
- `missionsInChapter` carries the title; `lib/gates.ts` otherwise still returns ids and numbers only.
- Enforced by `lib/picker.test.ts`, which opens every chapter of the real curated data (with and without a selected mission, and with every mission as the current one) and fails if a title outside the opened chapter, a slug, an unopened optional or an unreached chapter name appears, and checks the opened chapter's titles do appear.

Picker descriptions and parallel groups (sixth amendment, 2026-12-02, [ADR 0022](0022-parallel-groups-and-mission-descriptions.md)):

- A main mission may carry a `description`, shown only on the picker's confirm card for the selected mission. Because the picker shows any chapter's titles to anyone who opens it, a description may name only its own chapter's missions at or before itself and only names visible at the first mission, and never a chapter name.
- Missions that can be played in either order form a `parallel_group`, listed under an "Any order" label; the player picks the first one they haven't finished, so gating stays linear. The group slug never reaches the client.
- Enforced by `lib/description-text.ts` (data tests) and `lib/picker.test.ts`, which fails if a description shows for any row but the selected one, outside its chapter or with nothing selected, or if a group slug appears.

Title words (seventh amendment, 2026-12-20, owner decision):

- The text rules block a later mission's whole title or alias, but not one word of it: three lines named Crosstown, a district and a word of the later main mission Crosstown Traffic, before that mission (fixed by hand under owner ruling 5, 2026-12-04, PR #209). A main or optional mission may therefore carry `title_words`, a non-empty list of words or phrases of its own title (whole-word, same normalisation as the other text rules, none the whole title, none repeated).
- Curated text shown before the mission (the same "shows at" gate as its title) must not contain any of them, as whole words, in every rule that bans the mission's title or aliases (`lib/item-text.ts`, `lib/description-text.ts` and the rules built on them). A title word is not an alias: search does not match it and no screen shows it. Evidence `note` fields are not rendered and not checked, as before.

## Consequences

- Every item must carry `visible_after_mission`, the single visibility field; curated data validation fails without it.
- The onboarding mission picker must itself be spoiler-safe: chapter first (named "Chapter N" until reached), then missions within the chosen chapter listed by number and title (fifth amendment, 2026-12-02); no other chapter's titles are shown.
- `lib/gates.ts` returns mission ids and numbers, never titles, except `missionsInChapter` for the picker's opened chapter. Other titles come from a separate lookup, so each place a title is shown is a deliberate, reviewable call.
- Opening later content on purpose (a spoiler mode) is a setting, off by default. Not built in v1: no screen reads `spoilerMode` for gating, and More shows "Spoilers: safe" read-only (2026-11-27).
