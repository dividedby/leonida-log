# Scrapers

Watches guide sites for new and changed pages and stores what it finds in the server database (ADR 0003, ADR 0007). Nothing it fetches is committed or rendered raw. Source list and reliability notes: [../docs/sources.md](../docs/sources.md).

```sh
DATABASE_PATH=data/local.db pnpm db:migrate     # scrapers never migrate
DATABASE_PATH=data/local.db pnpm scrape         # all enabled sources
```

| Flag                             | Meaning                                                                                                                                                                                                                                                                                               |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--source x[,y]`                 | Only these sources. Errors on an unknown or disabled id.                                                                                                                                                                                                                                              |
| `--since YYYY-MM-DD`             | On a source's first run only, pages last modified before this are recorded as baselines without fetching. Also the report's start date.                                                                                                                                                               |
| `--report-only`                  | Rebuild the report from the database; no fetching.                                                                                                                                                                                                                                                    |
| `--dry-run`                      | Fetch and diff, write no rows and no report.                                                                                                                                                                                                                                                          |
| `--github-search`                | Run the `github` source's repo search now. It otherwise runs at most once every 7 days; `--since` does not force it.                                                                                                                                                                                  |
| `--purge <source>`               | Delete every tracked page of that source id and, by cascade, its candidates. Prints the counts and does nothing else. Works for ids no longer in the registry.                                                                                                                                        |
| `--wayback <url[*]> [--since D]` | Print Wayback captures (a trailing `*` means prefix). No database writes.                                                                                                                                                                                                                             |
| `--backfill [--max N]`           | Fetch only pages never fetched, newest first, up to N per source (default 300, about 38 minutes with discovery). Stores their text, emits no candidates, writes no report. Run one source per invocation. See [Backfill](#backfill). Not combinable with `--since`, `--feed-only` or `--report-only`. |
| `--feed-only`                    | Poll only the sources with a feed (`keengamer`): one request each, no sitemaps, no report. Not combinable with `--since` or `--report-only`. See [the feed poll](#keengamer-feed).                                                                                                                    |

Exit codes: 0 done, 1 bad arguments or setup (missing `DATABASE_PATH`, unmigrated database), 2 a source's listing couldn't be read.

## How a run works

For each enabled source, in rank order (`sources/index.ts`):

1. **Discover.** The module lists pages cheaply (WP REST, a sitemap, or an HTML index), each with a remote modified time when the source has one.
2. **Decide**, per page, against the `sources` table:
   - Not seen before: fetch it and emit a `new` candidate. The one exception is a source's first run with an explicit `--since`: a page older than that is stored as a baseline row and not fetched. Without `--since` (and on every later run, whatever `--since` says) nothing is baselined, so a page a cap deferred is simply found again next run. (`--since` is also passed to discovery, which defaults to 14 days back on a first run so a WP REST source lists less.)
   - Never fetched (a baseline row, or a row whose last try failed with a 403, 429, 5xx or network error): fetch it, even if its modified time hasn't moved.
   - Seen and fetched, and the listing's modified time is not later than the stored one: skip without fetching.
   - Otherwise fetch with the stored `ETag` / `Last-Modified`. A 304 or an identical content hash only updates `checked_at`; a different hash stores the new extract and emits a `modified` candidate with a diff summary.
3. **Cap.** At most `maxPagesPerRun` network fetches per source (default 40; VI Field Guide and IGN 300, GTABase and GameWith 150), never-fetched pages first, then changed ones, each newest remote modified first and then least recently checked. While a source has a never-fetched backlog, those pages go first and crowd out re-fetches of changed pages (they wait, deferred, until the backlog is gone), and the weekly report lists the pages fetched for the first time as `new` candidates, old pages included. The rest are deferred and found again next run: nothing is stored for a deferred page, and a stored row keeps its old modified time.
4. **Record failures.** A 403, 429, 5xx, network error or empty extract is written to the page's row (`http_status`, `checked_at`; a new page gets a row), so failures are countable: `select http_status, count(*) from sources where fetched_at = 0 group by 1`. `http_status` is 0 for a request that got no answer and -1 for a 200 whose extract was empty. A 404 and an empty extract are settled: the page waits for its modified time to move. The others are tried again next run. A 403, or a 429/503 that survives its retries, still stops the host for the run; nothing is retried past a block. Every failure is also counted in the Errors column.
5. **Extract.** `extract.ts` keeps headings, paragraphs, list items and table cells of the main content, drops chrome, scripts and "Updated ..." / view-count lines, and hashes the normalized text so dynamic noise doesn't flip it.
6. **Hints.** `hints.ts` matches curated mission titles (case-insensitive, word boundaries, 5+ characters) in the page and sets `mission_hint` (slugs) and `gate_hint` (the first gate at or after the latest main mission named).

A `candidates` row holds the change kind, hints, content hash, a JSON diff summary (headings added/removed, paragraph counts, up to three short snippets) and `raw_extract` (the normalized text, at most 50,000 characters). Review and promotion stay manual.

## Sources

| id             | Method                   | Notes                                                                                                                                                                                                                                                                               |
| -------------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vifieldguide` | sitemap                  | Whole site (about 290 URLs, all GTA 6), no URL filter; 300 fetches a run covers it. Per-URL lastmod is date-only. Runs first. Tier B (demoted 2026-12-07), no feed: its Atom feed holds summaries only and is not used, so `--feed-only` skips it.                                  |
| `powerpyx`     | WP REST, category 258221 | Content comes with the listing, so no per-page fetch. `modified_after` from `--since`.                                                                                                                                                                                              |
| `gtabase`      | sitemap index            | Index lastmod is regenerated daily, so every English child is read and per-URL lastmod compared. 150 fetches a run.                                                                                                                                                                 |
| `ign`          | sitemap                  | About 2,100 wiki URLs, 300 fetches a run, never-fetched pages first, then newest lastmod first; the backlog is also drawn down by `--backfill`. IGN's terms ban automated retrieval; the owner chose breadth (ADR 0007). Remove the module and purge its candidates if IGN objects. |
| `keengamer`    | RSS feed                 | Pages and `/rss` are behind a Cloudflare challenge the scrapers never try to pass, so no article page is fetched: see [KeenGamer feed](#keengamer-feed). Wayback is not used.                                                                                                       |
| `game8jp`      | gzipped sitemap          | Redirects to an S3 host; its robots.txt answers 4xx, which counts as allow. Only `https://game8.jp/gta6/<digits>`. Pages carry JSON-LD `dateModified`.                                                                                                                              |
| `gamewith`     | sitemap                  | Only `https://gamewith.jp/gta6/<digits>`. 150 fetches a run.                                                                                                                                                                                                                        |
| `vandal`       | HTML index               | No lastmod: change detection by hash. The hub is tracked as a page; 20 chapters per run, least recently checked first. ISO-8859-1 decoded by Content-Type.                                                                                                                          |
| `github`       | GitHub REST API          | Datamine files in public repos, watched by last-commit sha, plus a weekly repo search. Not a page source: see [GitHub](#github). Tier B in `docs/sources.md`.                                                                                                                       |

**Switching a source off:** set `enabled: false` in its module, or set `SCRAPERS_DISABLED=ign,keengamer` (comma list of ids) in the environment. `--source` picks among enabled sources only.

## GitHub

The `github` source (`sources/github.ts`) watches datamine files through the GitHub REST API only, and stores commit metadata only: shas, dates, commit messages and `+`/`-` counts, never file content or diff lines (ADR 0024: datamines are research input, not stored). `github.com` and `raw.githubusercontent.com` disallow `/*/raw/`, `/*/commits/` and `/*/tree/` for `*`, so they are never fetched; the `url` stored for a watched file (`https://github.com/<repo>/blob/HEAD/<path>`) is display only. `api.github.com/robots.txt` answers 404, which reads as allow-all. Requests go through the polite layer, 2 s apart, with `Accept: application/vnd.github+json` and `X-GitHub-Api-Version: 2022-11-28`.

What it watches is in `scrapers/config/github.yaml` (validated with zod on load): `watch` (repo and file paths), `discovery` (query, `every_days`, `keywords`, `exclude_patterns`, `blocklist`). Adding a repo or a path needs no code change.

- **Change detection is by commit sha.** Each watched file is one tracked row. `GET /repos/{repo}/commits?path=...&per_page=1` is sent with the stored ETag; a 304 (not counted against the rate limit) or the same sha means nothing changed. `content_hash` is the sha and `remote_modified` the commit date.
- **First sighting** emits a `new` candidate: a header (repo, path, sha, date, message, the tier line) and a "First seen at {sha}" line. No file is fetched and no directory listing is read; the `contents` endpoint is never called.
- **A different sha** costs one `GET /repos/{repo}/compare/{old}...{new}` per repo and sha pair, shared by every path that moved with it, and emits a `modified` candidate: the commits in range (repo-wide) and the file's status and `+`/`-` counts. The counts come from the compare's `additions` and `deletions`; the patch it returns is never read. If the old sha no longer exists, the latest commit alone.
- **Candidates** carry `category_hint` `datamine` and the line `Tier B — datamine: IDs real, labels community guesses`; the report prints that line under the `github` heading. Mission hints come from commit messages only (titles rarely appear there).
- **Rate budget.** The unauthenticated limit is 60 requests an hour per IP. Every response's `x-ratelimit-remaining` is read; below 5 the run stops calling GitHub, logs how many requests it deferred, and the next run picks them up. A 403 or 429 with `x-ratelimit-remaining: 0` is rate limiting, not a block: the run logs the reset time and stops, and the next run tries again. A first run costs about one request per watched path plus one for the repo search (about 18 with the current watch list); later runs about one per watched file, mostly 304s.
- **Discovery** runs at most once every `every_days` (tracked by the `https://api.github.com/search/repositories#gta6-datamines` row's `checked_at`; `--github-search` forces it). It searches repositories pushed since the last search (30 days back the first time) and keeps those whose name, description or topics contain a keyword and match no exclude pattern, dropping forks, repos already watched and blocklisted repos. Each repo not seen before becomes a `new` candidate with category `datamine-discovery` and the line "Review only: not watched. Add to scrapers/config/github.yaml after review." Nothing found this way is ever watched automatically; seen repos are not reported again.
- **Blocklist.** `discovery.blocklist` holds repos that look like malware lures (for example a "PC port" with a LAN tool and a download). A blocklisted repo is never reported, and listing one under `watch` fails config validation.
- Releases, archives (zipball, tarball) and `download_url`s are never requested.

## Run time

The polite layer starts the host gap (5 s) when the previous response ends (`fetch/politeFetch.ts`), so a fetch costs the gap plus the response. Measured gaps between consecutive fetches in the server database: Game8 JP 5.5 s, GTABase 5.7, VI Field Guide 6.0, Vandal 6.1, IGN 6.4, GameWith 6.6. The planning figure is 6.5 s (`FETCH_RESPONSE_MS` in `types.ts` adds 1.5 s to the gap), and discovery for every source takes about 5 minutes (`DISCOVERY_MS`).

The weekly caps add up to 300 (VI Field Guide) + 300 (IGN) + 150 (GTABase) + 150 (GameWith) + 40 (Game8 JP) + 20 (Vandal) = 960 fetches. With every cap spent, which the never-fetched backlogs keep happening for weeks, that is 960 x 6.5 s = 104 minutes + 5 minutes of discovery = **109 minutes**. The scrape unit's `TimeoutStartSec` is that plus 25% (136 minutes) rounded up to 15 minutes: **150 minutes** (`deploy/leonida-log-scrape.service`; it was 45 minutes, which the 300-fetch caps already exceeded). The retry budget (up to 12 minutes) sits inside the margin. A quiet week, with no backlog, fetches a few dozen pages and takes minutes. `sources/sources.test.ts` reads the unit file and fails if the caps stop fitting in it, so raise the caps and the timeout together. The unit file is a host file: after a deploy that changes it, the owner reinstalls it (`deploy/README.md`).

## Backfill

`pnpm scrape --backfill --source ign [--max N]` reads the pages a source lists that were never fetched: baseline rows from earlier runs, and pages a cap deferred. It takes them newest first, at most `--max` (default 300) per source, with the same pacing and robots rules as a weekly run, and stores each page's text and hash. It emits no candidates (the pages aren't changes, and a week's report would drown in them), writes no report and prunes nothing. Pages that already have text are left alone, and so are pages whose last answer was a 404 or an empty extract. Discovery runs first, so a row that has dropped out of the listing isn't fetched. It exits 0, or 2 when a listing can't be read.

- **Time.** 300 fetches at 6.5 s are 33 minutes, plus discovery for the one source (a few minutes; gtabase reads its index and every child sitemap first), so about 38 minutes for one source. A run over several sources adds them up, so use `--source` for one source per invocation; the CLI logs an estimate (with 5 minutes of discovery) and warns above 45 minutes. A source with a smaller backlog finishes sooner.
- **How many runs.** On 2026-12-17 the backlog was IGN 1,626 pages (6 runs), GTABase 1,365 (5), Game8 JP 590 (2), GameWith 355 (2) and VI Field Guide 42 (1), 16 runs and about 7 hours of fetching in all. PowerPyx's 378 rows come with the listing, so one run (`--source powerpyx`) fills them with no page fetch. The weekly runs also draw the backlog down, up to 960 pages a week.
- **On the server.** Run it by hand as root, one source per invocation: `leonida-log-scrape --backfill --source ign`. It is not started by a unit, so no systemd timeout applies; the weekly unit runs with no arguments. It takes the same lock as the weekly run, so don't start it near Monday 06:15 or while a deploy is waiting. Run it again until it logs `deferred 0`.

## KeenGamer feed

`https://www.keengamer.com/feed/` is open and allowed by robots.txt; it holds the newest 20 items (about 9 hours), each with the full article HTML in `<description>`. The `keengamer` source (`sources/keengamer.ts`, `rss.ts`) keeps the items whose `<category>` includes "Grand Theft Auto VI" and hands each to the run with its body in hand, so the page fetch is skipped (the same path PowerPyx uses). Rows are keyed by the canonical URL (`https://www.keengamer.com/<path>/`, query and fragment dropped, the sitemap's form), titles and `pubDate` (shown as the modified time until a sitemap lastmod is known; never used for change detection) come from the feed and the body goes through the usual extractor, so change detection is the content hash: a polled item that hasn't changed only updates `checked_at`.

- **No article page is ever fetched.** A sitemap URL that isn't in the feed is not stored. robots.txt also rules out `/wp-json/` and `?` URLs, so the feed can't be paged: items that scroll out of it between two polls are missed.
- **Two ways to run it.** The full run reads the feed, then the sitemaps (as before: post sitemaps at or after `--since`, else the 3 newest) only to add each item's lastmod; a sitemap that can't be read is logged and ignored. `--feed-only` reads the feed alone and writes no report, so a run costs one request.
- **A feed that can't be read fails discovery** (HTTP error, a robots block, or a body with no items), so the run exits 2. There is no conditional GET for the feed: it changes about every 30 minutes, so a 4-hourly poll would almost never get a 304.
- **Wayback.** KeenGamer no longer uses Wayback captures: it fetches no article page, so the mid-run `fallback` hook has nothing to replace, the captures found none of 74 pending pages when last tried, and the feed supplies the text. `--wayback` and the `fallback` module hook remain for other uses.

## Environment

| Variable            | Use                                                            |
| ------------------- | -------------------------------------------------------------- |
| `DATABASE_PATH`     | SQLite file. Required, except for `--wayback`.                 |
| `SCRAPERS_DISABLED` | Comma list of source ids to skip.                              |
| `SCRAPE_REPORT_DIR` | Report directory. Default `data/scraped/reports` (gitignored). |

## Politeness rules

- User-Agent `LeonidaLogBot/0.1 (+https://github.com/dividedby/leonida-log)`. It never imitates a browser and never contains `Claude`, `Code` or `Cursor` (a test enforces it).
- robots.txt (RFC 9309): fetched once per host per run; group chosen by the `leonidalogbot` token, else `*`; longest match wins, Allow wins ties; 4xx other than 429 means allow all; 429, 5xx or a network error (after retries) means disallow all for that host this run; Disallowed URLs are skipped and counted. Every redirect hop's host is checked too.
- One request at a time per host, at least 5 s apart (a source's `minIntervalMs`, or the robots `Crawl-delay` capped at 60 s, whichever is larger). Sources run one after another.
- Conditional GET, 30 s timeout, 5 MB body cap, at most 5 redirects.
- Retries: a timeout, network error, 429 or 5xx (robots.txt included) is retried up to 2 times, waiting `Retry-After` or else 10 s, then 20 s; the host interval still applies. A `Retry-After` over 60 s is not waited out: the request gives up. 4xx other than 429, robots blocks, the body cap and the redirect limit are never retried. A run has 8 retries in all, shared by every source, so retries add at most 12 minutes to a run (each at most 60 s of waiting plus a 30 s request). The unit's `TimeoutStartSec` is 150 minutes, sized to the weekly caps: see [Run time](#run-time). Only the final attempt's outcome counts below.
- 429 or 503 still failing after its retries stops that host for the run. 403 stops the host for the run, and so do 3 consecutive URLs that fail after their retries (5xx, timeout or network error; any other response resets the count). Other 4xx are recorded on the URL.
- A listing (sitemap index, child sitemap or feed) that still fails after its retries fails that source's discovery, and the run exits 2. KeenGamer's sitemaps are the exception: they only add lastmod, so a failure is logged and the feed's items are kept.
- No headless browsers and no JavaScript execution: pages that need it yield an empty extract, which is logged and recorded without content (`http_status` -1).

## The weekly research pass

Each run writes `changed-since-<YYYY-MM-DD>.md` and `latest.md` to the report directory (`--since`, default 7 days back). It opens with per-source counts (discovered, fetched, unchanged, changed, new, baselined, deferred, robots-blocked, errors; errors include every recorded failure), then lists changed pages grouped by gate hint (story order, then "No gate hint") and source: title, URL, change kind, remote modified, mission hints with order numbers, headings added or removed, paragraph counts and up to three short snippets. Read it, open the sources worth a look, and promote facts into `data/curated/` by hand with a source link. The file holds scraped snippets: it stays on the server and is never committed.

After the candidates the report has a "Top search misses" section (ADR 0020): the queries players searched that matched nothing they had reached, last seen inside the report window, top 20 by count, with total searches and last seen. The count is the total since the row was created, not that week's, so read it as a hint; the line under the heading says so. "None" means no miss was seen in the window. The queries are typed text and stay in the report on the server, never in git.

The table behind it, `search_misses`, is written by the app and read here. A full run prunes it after writing the report: rows last seen more than 90 days before the run are deleted. `--report-only`, `--dry-run` and `--feed-only` prune nothing. A database that has no `search_misses` yet (the migration not run) still gets its report, without the section.

## On the server

A second timer polls the KeenGamer feed every 4 hours (`deploy/leonida-log-feed.timer`, which starts `leonida-log-feed.service`: `leonida-log-scrape --feed-only`, same image and container, no report, no `OnFailure`; see [../deploy/README.md](../deploy/README.md)). The weekly report picks up what those polls stored.

A systemd timer on the VPS runs the scrapers every Monday at 06:15 America/Chicago (`deploy/leonida-log-scrape.timer`; the owner enables it with `install-host.sh --enable-scrape`, see [../deploy/README.md](../deploy/README.md)). It starts `docker compose run --rm scraper` from the deployed image, with `DATABASE_PATH=/data/leonida.db` and `SCRAPE_REPORT_DIR=/data/reports`, which are `/var/lib/leonida-log/leonida.db` and `/var/lib/leonida-log/reports/` on the host. The container is capped at 256 MB. A run holds the deploy lock, so a deploy that starts during a scrape waits (and fails after 10 minutes; re-run it). Read the report at `/var/lib/leonida-log/reports/latest.md`.

Exit 0 is a clean run. Any other status (1 bad setup, 2 a source's listing could not be read) fails the unit and sends one alert to Discord #attention through `OnFailure=host-alert@attention:`. To switch a source off on the server without a deploy, set `SCRAPERS_DISABLED=ign,keengamer` in `/etc/leonida-log/compose.env`. Run one by hand with `systemctl start leonida-log-scrape.service` and `journalctl -u leonida-log-scrape`. The unauthenticated GitHub budget (60 requests an hour) is per IP and shared with everything else on the host.

## Alias sweep

```sh
pnpm sweep:aliases [--out <file>]
```

Lists candidate search aliases (ADR 0020) from the titles of the `sources[]` on every curated item, optional mission and POI. Offline: it reads `data/curated` through `loadCurated()` and needs no network and no database. It prints to stdout, or writes `--out <file>`. Nothing is applied: a person reads the list and adds real names to `aliases` by hand. Re-run it after a research pass adds sources.

For each source title it:

- strips the outlet prefix (the text up to the first colon, "IGN: ");
- splits at commas, brackets, dashes and sentence stops, and takes runs of capitalised words ("of", "the", "and" and `'s` may sit inside, never at an end), as windows of 1 to 4 words;
- breaks runs at a small stoplist (outlet names, walkthrough, guide, mission, location, how to, GTA, Grand Theft Auto, Vice City, Leonida, Jason, Lucia and the like; `STOP_WORDS` and `STOP_PHRASES` in `alias-sweep-lib.ts`);
- keeps only the maximal windows: one that a longer window of the same title contains is dropped ("Santos" inside "Los Santos Corkers"). A run longer than 4 words gives overlapping 4-word windows;
- drops a candidate whose normalised form (`lib/normalize.ts`, the form search matches on) is a whole-word run in the entry's own title or name, `how_to`, `location`, `description`, `note` or existing aliases;
- drops a candidate whose normalised form equals, as a whole string, the name of another curated thing: a main or optional mission title, chapter name, area name or alias, trophy name, collectible set name, POI name or any item's title. Those are cross-references, not other names for this entry.

Output is grouped by entry kind and id, items then optional missions then POIs, each in loaded order (optional missions are in opens-order, as `loadCurated()` sorts them), with only entries that have candidates. The header gives the candidate and entry counts and how many each of the two window rules dropped (sub-windows, cross-references; counted per source title). Each line is `candidate | source title it came from | N of M sources`, where N counts the entry's sources that name the candidate and M is the entry's source total; within an entry the most-named come first. The heuristic is still noisy: review is the only filter.

## Purging a source

`pnpm scrape --purge <source>` deletes the source's `sources` rows and its candidates, then exits without scraping.

- **A site objects (ADR 0007):** remove the module from `sources/index.ts` (or set `enabled: false`), then purge it. The id doesn't need to be in the registry.
- **An extractor or selector change:** stored hashes belong to the old extraction, so every page would look changed or stale. Purge the source, then run it again to re-extract from scratch: a weekly run fetches up to its cap, newest first, and `--backfill` reads the rest (pass `--since` to the first run to baseline older pages instead).

## Adding a source

1. Create `sources/<id>.ts` exporting a `SourceModule` (`types.ts`): `id`, `name`, `enabled`, `hosts`, optional `minIntervalMs` and `maxPagesPerRun`, `method`, and `discover(ctx)` returning `PageRef[]`. Optional `fallback(ctx, pending)`: called once if the host is stopped mid-run, with the pages deferred by the stop; return replacement refs (e.g. Wayback captures with `fetchUrl`). Fetch only through `ctx.fetch` (the polite layer); throw if the listing can't be read. Add an `extract` built with `extractorFor([...selectors], [...drop])` when the generic main-content pick isn't right; `drop` lists selectors for chrome inside the content (a "Last updated" stamp, a rating widget) removed before hashing.
2. Register it in `sources/index.ts` (rank order).
3. Test `discover` against a hand-written fixture (`sources/sources.test.ts`). Fixtures are synthetic: never paste real guide text.
4. Add it to the table above and to the changelog.

A source that isn't a set of pages (an API where change is a commit sha) can define `watch(ctx)` instead: it makes its own change decision from `ctx.stored` (a read-only view of its rows), returns the rows to store and any candidates, and `run.ts` persists them (`watch.ts`). `discover` then returns `[]`. `github` is the only one.

## Tests

`pnpm test` runs everything with a fake network and a fake clock; no test touches a real site.
