# Leonida Log

A phone-first, spoiler-gated guide to GTA 6, built around where you are in the story: what to do before each point of no return, and how to go into the next chapter as strong as possible. It lives at gta.dvdby.cc.

Status: v1 in development. App skeleton, design system, onboarding, Home, the checklist, Stats and More are in place; the rest lands per [docs/plans/v1.md](docs/plans/v1.md).

## v1

- **Story position:** set your current mission. Nothing past it renders.
- **Before you move on:** a checklist for each point of no return, starting with Tourist Trap, grouped by category.
- **Stats:** Strength, Cardio and Focus (levels 0-4) for Jason and Lucia, set by tapping a ring.
- **Romance and criminal profile:** two guidance screens under More from Coming Home, with nothing stored. Romance shows the four relationship levels, the checklist rows that move the meter, what raises and lowers it, and, from Ocean Beach until Sunset, a warning to reach level 3 first. Criminal profile lists the five tiers.
- **Settings:** theme (system, light or dark).
- **Map:** the checklist placed by area on an original schematic of Leonida; tap a reached region or a county's name for its sheet. Counties, regions and districts each have a sheet, linked from one another's rows, and Vice City's sheet has its own district map. A sheet also lists the places (points of interest) in its area and districts under Places, with the found checkbox and the easter-egg bar as on the Places screen. Rows show their finest area inline, and detail pages link the full area path.

## Docs

- [docs/design.md](docs/design.md): goals, screens, data model, architecture
- [docs/branding.md](docs/branding.md): name, logo, palette, type, voice
- [docs/plans/v1.md](docs/plans/v1.md): v1 delivery plan, one PR per step
- [docs/sources.md](docs/sources.md): source ranking, copy chains and which sites get a scraper
- [docs/adr/](docs/adr/): decisions
- [CONTEXT.md](CONTEXT.md): glossary
- [Design reference](https://claude.ai/artifact/FL8isDnFAyobGqPrkFeb9W): the visual source of truth

## Development

Node 26 and pnpm.

```sh
pnpm install
DATABASE_PATH=data/local.db pnpm db:migrate
DATABASE_PATH=data/local.db pnpm dev
pnpm test
```

`pnpm test` runs at most 2 Vitest workers (`maxWorkers` in `vitest.config.mts`), so a full run fits on an 8 GB machine; CI passes `--maxWorkers=4`. Pass `--maxWorkers=<n>` to override it for one run.

Routes: `/` (Home; redirects to `/onboarding` until a story position is saved), `/onboarding` (story position picker), `/checklist` (the next point of no return's list; ticked rows stay listed so they can be unticked, and it has the "Mark mission done" control), `/checklist/item/[id]` (a row's detail sheet, only for visible content; a muted "Also called" line lists the entry's aliases, ADR 0020, and a "Collections" line links the related sets that have a page, ADR 0023), `/done` (confirmation before moving on from a point of no return), `/stats` (tap a ring to set a level; under the cards, how stats rise, where to train and the Fitness challenges, gated like the checklist), `/more` (story position, Trophies, Collections and Places links, Romance and Criminal profile links from Coming Home, the theme setting, and What you own: Own or Don't own per paid edition, hiding Ultimate Edition content you don't own, ADR 0021), `/more/trophies` (the trophy list by section, ticked as the game awards each one) and `/more/trophies/[id]` (a trophy's requirement, its linked entries and sources, only for visible trophies), `/more/collections` (a counter per collectible set the player has reached, grouped as the game's Progress screens are, stepped with − and + or set from a number field; a set that lists its spots links to its page, and a complete set counts its ticked spots instead) and `/more/collections/[id]` (a set's spots by section or area, each ticked as found, with the count read-only once the set is complete and one locked line for spots not yet reached, ADR 0023; the same 404 as an unknown id for a hidden or spot-less set), `/more/places` (the points of interest the player has reached, by kind: landmarks, easter eggs and viewpoints are marked found with a checkbox, an unfound easter egg hides its name behind a tap-to-reveal bar, and the service kinds are plain rows), `/more/romance` (the four levels, the relationship rows ticked like the checklist's, what raises and lowers the meter, and the stakes warning from Ocean Beach until Sunset; before Coming Home it goes back to `/more`), `/more/criminal-profile` (the five tiers and what moves and changes each, from Coming Home; before it, back to `/more`), `/search` (results for `?q=` over what the player has reached: areas, then places, then collectible spots by set, then the main missions reached so far as plain title-and-description rows, then checklist rows by category, tickable; items, optional missions, main missions and places also match their curated `aliases`, which the results never show; reached from the search field on the Map, ADR 0015 and ADR 0020), `/components` and `/api/health`. The app reads the database per request and never migrates it, so run `pnpm db:migrate` against `DATABASE_PATH` before `pnpm dev`, with `DATABASE_PATH` set for both (`.env.example` names it).

`/components` (noindex) shows every UI component in light and dark at 375px. The PWA icons in `public/icons/` are committed; after changing `app/icon.svg`, regenerate them with `node scripts/make-icons.mjs`.

## Scrapers

`scrapers/` watches eight sources (the guide sites PowerPyx, GTABase, IGN, KeenGamer, Game8 JP, GameWith and Vandal, plus datamine files in public GitHub repos through the GitHub REST API) for new and changed pages and writes candidates to the server database, never to the repo. It respects robots.txt, spaces requests per host and uses no headless browser.

```sh
DATABASE_PATH=data/local.db pnpm scrape --dry-run              # fetch and diff, write nothing
DATABASE_PATH=data/local.db pnpm scrape --source powerpyx      # one source
DATABASE_PATH=data/local.db pnpm scrape --report-only --since 2026-11-20
DATABASE_PATH=data/local.db pnpm scrape --purge ign             # drop a source's pages and candidates
DATABASE_PATH=data/local.db pnpm scrape --feed-only            # poll KeenGamer's feed only (the server does this every 4 hours)
pnpm scrape --wayback 'keengamer.com/articles/guides/gta-6-*'  # list Wayback captures, no DB
```

Each run writes `data/scraped/reports/changed-since-<date>.md` (and `latest.md`) for the weekly research pass. Switches, env vars and how to add a source are in [scrapers/README.md](scrapers/README.md).

The database is one SQLite file at `DATABASE_PATH`. Migrations never run at app start: run `pnpm db:migrate` after `pnpm install` and after pulling a new migration. After changing `lib/db/schema.ts`, run `pnpm db:generate` and commit the SQL in `drizzle/`.

## Deploy

A merge to `main` deploys. `.github/workflows/deploy-vps.yml` re-runs typecheck, lint and tests, builds one image (`Dockerfile`) for linux/amd64 and linux/arm64 on native runners, smoke-tests each, pushes the multi-arch `ghcr.io/dividedby/leonida-log:<sha>`, then tells the VPS over SSH to run that SHA with `compose.yaml`: pull, snapshot the database, migrate, start, and roll back to the previous image if `/api/health` does not report the new SHA. The app listens on `127.0.0.1:5100` behind a Cloudflare Tunnel and Access. A migration must stay readable by the previous release (expand first, contract in a later deploy). The root-run host files are installed by the owner by hand; the runbook is [deploy/README.md](deploy/README.md), the decisions are in [ADR 0005](docs/adr/0005-hosting.md).

`GET /api/health` answers `{"ok":true,"revision":"<sha>"}` once the database has its schema, and 503 otherwise.

## Data

Curated data at its current best-evidence value (ADR 0008) lives in `data/curated/` and is committed: `missions.yaml` (chapters, the 91 main missions in story order, and optional missions with when they open and close), `gates.yaml` (points of no return), `areas.yaml` (the map's counties, regions and districts and when each becomes visible), `training.yaml` (the Stats how-to: three rules and the ten Fitness challenges, each challenge with sources; ADR 0012), `pois.yaml` (points of interest, each with a kind, an area, when it becomes visible, sources and, for training places, stats and a fee; the twelve training places Where to train lists, plus researched shops, safehouses, services, activities, landmarks, easter eggs and viewpoints; a checklist item can point at one with `poi` and takes its area; ADR 0018), `trophies.yaml` (the game's 55 trophies, each with its grade, section, a requirement in our own words, the item and optional-mission ids that count toward it and sources; ADR 0014), `collectibles.yaml` (the collectible sets the Collections screen will count, each with a total, the game's 100% figure, an optional trophy and target, when it becomes visible and sources, and optionally the set's `spots[]`, each with an area, a one-line location, an optional `section` heading, its own gate, sources and a required `evidence` note, and a set may `counts: sections`; ADR 0016 and ADR 0023), `romance.yaml` and `criminal-profile.yaml` (the text for the Romance and Criminal profile screens, built in v7 step 3: the relationship level ladder, what raises and lowers the meter and the late stakes block, and the five profile tiers; each entry has `visible_after_mission`, sources and a required `evidence` note that is stripped on load, and the stakes block also has a required `before_gate` and an optional `lost_at_mission`; ADR 0019) and `items/<gate>.yaml` (checklist items, each with sources and optional `aliases`, other names guides use that search finds and the detail page lists, which `missions.yaml` optional and main missions and `pois.yaml` POIs may carry too, ADR 0020, and optional `collections`, the set ids the detail page links, which optional missions may carry too, ADR 0023; an item or optional mission that moves the relationship meter carries `romance: true`; an item or POI that needs a paid edition carries `requires: ultimate` or `gta-plus` and is hidden from a player who doesn't own it, ADR 0021). It is validated on load and in tests, so an item, rule, point of interest, challenge, trophy, set, spot, or Romance or Criminal profile entry without `visible_after_mission` fails the tests. Scrapers in `scrapers/` enrich a database that stays on the server; scraped text is never committed or shown raw.

## Not affiliated

Leonida Log is a fan-made guide. It is not affiliated with or endorsed by Rockstar Games or Take-Two Interactive, and it uses no official logos or art.

## License

[MIT](LICENSE)
