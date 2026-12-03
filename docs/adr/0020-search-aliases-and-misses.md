# 20. Search aliases, searchable POIs and a zero-result log

Date: 2026-12-02
Status: Accepted. Extends [ADR 0002](0002-spoiler-gating-by-current-mission.md), [ADR 0015](0015-search.md) and [ADR 0018](0018-points-of-interest.md): see Extends.

## Context

Search (ADR 0015) matches an item's `title`, `how_to` and `location`, so a player who types the name a guide uses finds nothing when our text uses another. The case that started this was IGN's "Laptop Password and Auntie's Place La Perle Location" against `vanessas-laptop`, which never said "Auntie's place" (fixed by hand in #131). Points of interest are not searchable (ADR 0018, "Not searchable in v6"), so a gym or a landmark can't be found by name at all. And nobody sees which searches come back empty, so the gaps are found only when the owner trips over one.

The owner approved three pieces on 2026-12-02 and ruled on each in a popup:

1. Aliases: other names for an entry, found by search and shown on the detail page only.
2. POIs become searchable now, with their own aliases. The Romance and Criminal profile screens stay out.
3. A log of searches with no results, kept 90 days since last seen, with the top misses in the weekly scrape report.

Search is the feature most likely to leak (ADR 0015), so each piece is decided by what it may not do.

## Decision

### Aliases

- **Field:** an optional `aliases` list of strings on items, optional missions and POIs. Main missions, trophies, challenges and collectible sets have none. Areas already have `aliases` (ADR 0010), unchanged.
- **Rules (`parseCurated`):** each alias has a letter or digit after normalisation, is unique within its entry and is not the entry's own title or name. The same alias may appear on two entries ("the laptop"): search ANDs words and shows both.
- **Gate:** an alias is part of its entry. It is matched only when the entry is visible (`isVisible` for an item, `isTickable` for an optional mission, `isPoiVisible` for a POI), and is never read for a hidden one.
- **Text rules:** an alias is text shown at the entry's gate, so every text rule covers it there. The rules read at least the text search matches (an item's `title`, `aliases`, `how_to` and `location`; an optional mission's `title`, `note` and `aliases`; a POI's `name`, `aliases`, `description` and `fee`), and each is enforced by a curated-data test. An item's text, at its `visible_after_mission`, and an optional mission's text, at its `opens_after` anchor, name no later main mission (an item's or optional mission's own gate excepted), no optional mission that opens later, no chapter before it starts, no hidden area name or alias, no hidden trophy name, no hidden item title and no hidden POI name. A POI's text, at its `visible_after_mission`, names no later main or optional mission, no chapter before it starts, no hidden area name or alias, no hidden trophy name and no hidden item title; its aliases also name no hidden POI (its name and description may name a neighbour).
- **Search fields:** an item's, optional mission's or POI's aliases join the fields in ADR 0015, with the same normalisation and AND rule. A hit on an alias gives the same row as a hit on the title: rows and search results show no alias and no "matched on" hint.
- **On screen:** only the item detail page (`/checklist/item/[id]`, which also serves optional missions) shows aliases, as one muted line "Also called A, B." under the header, above the chips. It only renders where the detail page does, so it is gated by the entry's own gate. Checklist rows, result rows, Places rows and area sheets are unchanged.
- **POIs have no detail page** (ADR 0018, Later), so a POI's aliases are search-only. Nothing on screen shows them. Adding a POI detail page later adds the line there.
- **Where aliases come from:** curated by hand. A one-off sweep script lists capitalised names in `sources[].title` that an entry's own text lacks; a human picks the real names and a data PR adds them. Source titles are never searched or rendered (ADR 0003).

### POI search

- **What is searchable:** visible POIs (`isPoiVisible`: `visible_after_mission` reached and the area visible), closed ones too (past `lost_at_mission`), as the Places screen shows them. Fields: `name`, `aliases`, `description`.
- **Easter eggs (owner ruling 2026-12-02):** a visible easter egg is searched like any other POI, found or not. An unfound one shows as its PlaceRow with the spoiler bar (PoiSpoiler), as on Places, so the name stays covered until tapped. The bar is a courtesy, not a gate (ADR 0018): a match on a description word does point at the egg, and that is accepted, since the egg is past its mission gate.
- **Result layout:** a "Places" CategoryHeader with a match count (not done/total, as Areas) after Areas and before the checklist groups. Rows are the existing `PlaceRow` (shared by Places and the area sheets), ordered by `PLACES_KIND_ORDER` then file order, with area tag, chips, the found checkbox on discovery POIs and the spoiler bar on an unfound egg. The header counts areas, POIs and rows together. No LockedRow and no count of hidden POIs.
- **No-oracle (extends ADR 0015, and goes first):** the property test and the render sweep are extended to POIs before any POI search code exists. The reference data keeps visible POIs and removes hidden ones (it had emptied them all, since search read none); a visible POI's `lost_at_mission` is renamed like the other later slugs (its area is reached, so its slug stays). The queries gain every hidden POI's name, aliases, description and id (hyphenated and spaced), every hidden alias on items, optional missions and POIs, and the banned text gains the same. `checkedIds` and the stored found marks hold hidden ids too. No such test, no feature.
- **No Romance or Criminal profile search** (ADR 0019 Later), no trophy, training challenge, collectible set or main mission search.
- **Empty page:** the note under "Nothing you've reached matches “q”." becomes "Search looks through the checklist, the optional missions you've opened, the places and areas you've reached." Same for every query.

### Zero-result log

- **When:** `/search` renders with a non-empty normalised query and a total count of 0, for a story position that exists. A hidden title and nonsense both give count 0 and both log, so logging reveals nothing a player could read.
- **Not an oracle:** nothing in the app reads the table. The repository has a write method only; the reading code is the scraper's report. The page is the same whether the write succeeds, fails or is skipped, and a test renders it both ways.
- **What is stored:** table `search_misses`: `query` text primary key (the normalised words joined by one space, from the first 100 characters), `count` integer not null, `last_seen` text not null (a `YYYY-MM-DD` date, UTC). No user key, IP, user agent or per-search time, as `poi_visits` has none.
- **Migration (expand only):** `0005_search_misses`, a single `CREATE TABLE`. The previous release never reads it, so a rollback leaves an unused table, as with `poi_visits` (ADR 0018). Nothing to contract.
- **Write:** one upsert (`insert … on conflict(query) do update set count = count + 1, last_seen = excluded`), run through `after()` so the response doesn't wait, in a try/catch that swallows and logs any error. A page render with a side effect on GET is accepted for these reasons: SearchField is a plain form, not a link, so nothing prefetches `/search`; a request that does carry a prefetch header is skipped; a refresh or back-navigation counts again, and the count is "searches", not "people". No cookie or session is added to deduplicate, since that would be tracking.
- **Growth cap:** bots can send endless distinct queries. A new key is inserted only while the table holds fewer than 2,000 rows; existing keys still count. The 90-day prune below is the other bound.
- **Retention:** the weekly scrape run deletes rows whose `last_seen` is more than 90 days before the run, after it writes the report. A `--report-only`, `--feed-only` or `--dry-run` run prunes nothing.
- **Report:** the weekly scrape report (scrapers/report.ts) gains a "Top search misses" section: queries with `last_seen` inside the report window, top 20 by `count`, with count and last seen. `count` is the total since the row was created (and kept alive by later hits), not that week's count. A per-week counter would need a second key and more rows, so the section says "Total searches since first seen, for queries seen in this window." and doesn't claim more.
- **Scrape container DB access:** the scraper service mounts the same `/data` and `DATABASE_PATH` as the app, writable (compose.yaml). It reads and prunes the table through the same SQLite file under WAL and a 5 s busy timeout. The report file stays in `/data/reports`, outside the repo, so typed queries are never committed (ADR 0003, public repo).

## Extends

- **ADR 0002:** gating now covers aliases (visible only with their entry, under the same text rules) and POI search (visible POIs only; an unfound egg keeps its spoiler bar). The zero-result log is write-only from the player's side, so it can't be an oracle.
- **ADR 0015:** the searchable set gains visible POIs; the match fields gain `aliases`; the no-oracle property test and the render sweep are extended to POIs and aliases before the feature. The empty-page note changes (it is still one note for every query).
- **ADR 0018:** "Not searchable in v6" is lifted for POIs, and `pois.yaml` gains optional `aliases`. POIs still have no detail page, so they show no alias.

## Consequences

- Names players use but we don't write are found, at the cost of curated data to keep. The sweep finds candidates once; the miss log finds the rest from real searches.
- Two entries can share an alias, and a short alias word can match many entries: no ranking hides that (ADR 0015).
- A POI alias is invisible on screen: a player who finds a POI by an alias sees only its name. Accepted until POIs get a detail page.
- A new component of the results page (a Places group), a design-reference section for it and for the "Also called" line, and one more table with an expand-only migration.
- A search can match an unfound easter egg on a word of its covered name or description. The row keeps the spoiler bar, but the match itself says an egg fits the words. Accepted: the egg is past its gate.
- The miss count is a total, not a weekly one, so a query searched often and long ago can outrank a new one in a week it was seen once. The report shows both numbers, and the owner reads them as a hint.
- Typed text is stored on the server for up to 90 days after its last search. It holds no person, and the table is read only by the scraper.
- Plan in [plans/v8.md](../plans/v8.md): this docs step with aliases and POI search, the sweep and its data, then the miss log.
