# 15. Spoiler-gated search: a field on the Map, results on `/search`

Date: 2026-11-29
Status: Accepted. Extends [ADR 0002](0002-spoiler-gating-by-current-mission.md): see Extends.

## Context

Issue #62 asks for search. Search is the feature most likely to leak: a text match on hidden content, or a "no results" page that differs for a hidden title and for nonsense, tells the player what exists ahead. ADR 0002 forbids any such oracle, so the decision is as much about what search may not do as about where it lives.

Three placements were mocked in the design reference (v13, all three options; v14, the chosen one in light and dark at 375px):

- **A, a Search row on More** (dropped): two taps before you can type, and the feature hides in settings.
- **B, a search field on the Map, with results on their own page** (picked).
- **C, a search button in every header** (dropped): a new control on every screen, and it sits on the PostcardHeader's sun disc.

A sixth tab doesn't fit either: five tabs are already about 75px each at 375px.

The Map is the right home because it already covers everything the player has reached. The checklist only covers the next gate, so a search there would miss most of what is visible.

## Decision

- **Placement:** a SearchField on `/map`, under the PostcardHeader, and results on their own page, `/search?q=`. No other screen gets a field, and the TabBar stays at five tabs.
- **What is searchable:**
  - Visible items (`isVisible`), ticked ones included.
  - Opened optional missions (the `isTickable` set), closed ones included, as on the checklist.
  - Reached areas (`isAreaVisible`).
  - Out for now: trophies, training places, Fitness challenges and main missions. Adding one later means extending the no-oracle tests below to it first.
- **Matching rules:**
  - Fields: an item's or optional mission's `title`, `how_to` and `location`, and an area's `name` and `aliases`.
  - The query and the text are normalised the same way: lowercased, accents and punctuation stripped, runs of spaces collapsed.
  - The query is split into words and every word must appear somewhere in the entry's fields (AND).
  - An empty query (nothing left after normalisation) shows only the field. The query is capped at 100 characters.
  - No ranking and no fuzzy matching: a result is in or out, and the order is fixed by the layout below.
- **Result layout:**
  - The header counts visible matches only.
  - Areas come first, as NavRows with the Map's badge.
  - Rows follow by category, in the checklist's order, as ChecklistRows with their area tags, chips and detail chevrons. They are tickable through `setItemChecked`, which keeps its `isTickable` guard.
  - No LockedRow and no count of anything hidden, as on the Map (ADR 0010, 0011).
- **No oracle (extends ADR 0002):**
  - Search runs only over the visible sets. A hidden entry is never matched, counted or named.
  - With no matches the page reads "Nothing you've reached matches “q”." and the same note under it for every query: "Search looks through the checklist, the optional missions you've opened and the areas you've reached." A query for something hidden and a query for nonsense give the same page apart from the echoed query.
  - **Property test:** search on the full data returns exactly what it returns on the same data with every hidden thing removed. "Removed" means hidden items, unopened optional missions and unreached areas. Later main missions and unreached chapters stay as structure (order and chapter order), because the countdown and "Soon lost" chips on visible rows are computed from them. Their titles are replaced (`Mission 12`, `Chapter 3`), and their slugs are renamed everywhere they appear (`mission-12`, `chapter-3`), since the real slugs are the titles in kebab case. Gates after the next one keep their mission and order, with their `lost` entries and sources replaced, since only the next gate's list is ever shown. Trophies and training, which search does not read, are emptied. Orders and counts are the one thing left in the reference. They hold no names, and the search page shows none of them, so a page keyed on them is the accepted gap. A reference that kept the titles would let a leak keyed on them pass, since the same title is on both sides. It runs for every mission as the current one, on the real data and on a fixture with hidden items, optional missions and areas, and with `checkedIds` that also hold hidden ids (ticks left from an earlier story position), so a done count can't leak either. The queries are every hidden item and optional mission title, every hidden area name and alias, every later main mission title, every unreached chapter title, every later trophy and training name, every hidden id and slug (later missions, unreached chapters, hidden items, unopened optional missions, unreached areas, later trophies and training entries) both hyphenated and spaced, and nonsense. The tests compare the whole view (count, areas and rows), not a sample.
  - **Render sweep:** on top of the property test, the rendered page for each of those queries, at every mission, must be the same string on the full data (read through `getCurated()`) as on the reference data above, with nothing normalised. It is also checked for banned text (a later mission title, a hidden item, optional or area name, an unreached chapter name).
- **The form:**
  - SearchField is a plain GET form: one `q` input, a visually hidden Search button, no client JS and no suggestions as you type. The page that answers is server-rendered from `searchParams`, so a query is only ever matched on the server, against the gated data.
  - It is a new allowed exception to the offline plan's ESLint rule (docs/plans/v5.md, which builds ADR 0013) against a raw `<form` outside `ActionForm` and `ChecklistRow`. That rule exists to disable writes offline; a GET form writes nothing. If the rule isn't on `main` yet when search is built, the plans/v5.md step that adds it adds this exception too.
  - **Offline:** a results page the user has opened is saved like any other page (ADR 0013: the key is origin, path and search) and wiped on a gate change. Any other query, including a new one typed offline, gets the not-saved page. ADR 0013 itself is unchanged: a search page is an ordinary saved page under it.
- **Other ADRs:**
  - ADR 0008: no confidence labels on results.
  - ADR 0003: curated text only, never scraped text.
  - ADR 0010 and 0011: no locked counts beside the map, so none on search either.

## Extends

- **ADR 0002:** gating now covers search. A search reads only the visible items, opened optional missions and reached areas, so it can't be used to test whether a hidden title, name or alias exists. The no-oracle property test and the render sweep are its enforcement, as the leak tests are for the other screens.

## Consequences

- A new route (`/search`) and a new component (SearchField), plus a view model, `lib/search.ts`, that reuses the checklist's row builder and the Map's badge counts, so results can't drift from what those screens show.
- Search can't find a trophy, a training place, a challenge or a main mission, even a reached one. That is a missing result, not a leak. The cost of adding them later is extending the property test to each source first.
- A short query word can match most of the visible list. There is no ranking to hide that, and the AND rule keeps longer queries narrow.
- The echoed query is the one piece of user input on the page. It is rendered as text, so it can't carry markup, and the render sweep sees it on both sides alike, since the query is the same.
- Plan in [plans/v4.md](../plans/v4.md), "Search (#62)": this docs step, the view model with its property tests, then the screens.
