# 24. Game data and Rockstar assets: research input, never stored

Date: 2026-12-07
Status: Accepted. Narrows the CLAUDE.md rule on Rockstar art; extends ADR 0003 and ADR 0007.

## Context

Guides disagree about mission order, collectible counts, cutoffs and trophy requirements. Official pages and data taken from the game itself can settle many of these questions better than guides can. That includes Rockstar's site, Newswire, the trophy list, screenshots, data dumps, datamined text and ID tables, and decompiled scripts. Before this ADR, the repo rule only banned Rockstar logos, the wordmark, screenshots and key art from the repo, and said nothing about using game data for research.

The owner asked to allow Rockstar assets, screenshots, dumps and decompilations in the repo. The repo is public, so committing them would redistribute copyrighted work. The owner ruled (2026-12-07) to use them for research and keep them out of everything we store.

## Decision

- **Allowed as research input:** Rockstar assets and screenshots, the official site, Newswire and Support pages, the platform trophy lists, and data dumps, datamines and decompilations of the **retail** game. A researcher may read them to find or check a fact.
- **Never stored:** none of them is committed to the repo. None is kept on disk, including gitignored folders such as `research_notes/` and `reports/`, scratch files and caches. None goes into the server database. A research note records the fact and where it was found (repo, path, commit, label id), never a copied table, file, image or decompiled script.
- **Only our own output:** what reaches `data/curated` is our own fact in our own words, cited by URL like any other source (ADR 0008). A label id or a single extracted string may be quoted in an evidence note when it is the fact itself, for example a mission's internal name. A table or a passage of extracted text may not.
- **Leaked or stolen builds stay out:** that includes the 2022 Rockstar breach and any pre-release build. Nothing from them is read, cited or linked, even second-hand.
- **Scrapers keep to ADR 0007:** a polite rate limit, respect for robots.txt, a generic User-Agent and no headless browser. A scraper may watch a datamine for changes, but it stores only change metadata (commit sha, message, changed paths, line counts) and never the file's content.
- The ban on Rockstar logos, the GTA VI wordmark, screenshots and key art in the repo and the app is unchanged.

## Consequences

- docs/sources.md ranks official and datamined sources by reliability, and says which curated fields each one can settle.
- A datamine's IDs and strings come from the game, but community labels on them are guesses. Raw extracted data can carry a curated value alone (`explicit-source`) only for what it shows directly: the exact wording of a string, or a set's total from save-verified keys. It doesn't show mission order, gates or cutoffs. A label someone guessed counts for no more than its source's tier. Per-source tiers are in docs/sources.md.
- Researchers have to note what they found in their own words as they go, because the material can't be kept around to re-read. A file too large to read through the API in one call, such as a 51 MB text dump, is streamed and searched in memory, never saved.
- The `github` scraper stores commit metadata only. Rows it stored before this ADR held file lines and diff snippets, so they are purged on the server (`pnpm scrape --purge github`) and the source is re-run.
