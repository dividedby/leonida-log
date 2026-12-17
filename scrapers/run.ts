import type { CuratedData } from "../lib/curated";
import type { Db } from "../lib/db/open";
import { diffExtracts } from "./diff";
import { extractHtml } from "./extract";
import type { FetchResult, PoliteFetcher } from "./fetch/politeFetch";
import { createHinter } from "./hints";
import {
  insertCandidate,
  insertPage,
  loadExtract,
  loadTracked,
  STATUS_EMPTY_EXTRACT,
  STATUS_NETWORK_ERROR,
  updatePage,
  type TrackedPage,
} from "./store";
import {
  DEFAULT_BACKFILL_MAX,
  DEFAULT_MAX_PAGES_PER_RUN,
  type PageRef,
  type SourceModule,
} from "./types";
import { isLater, RAW_EXTRACT_MAX, toIso, truncate } from "./util";
import { runWatch } from "./watch";

const FIRST_RUN_DAYS = 14;
const DAY_MS = 86_400_000;

export interface SourceStats {
  id: string;
  name: string;
  discovered: number;
  fetched: number;
  /** Not re-fetched, 304, or same content hash. */
  unchanged: number;
  changed: number;
  new: number;
  /** Recorded without a fetch: older than an explicit --since on a source's first run. */
  baselined: number;
  /** Left for the next run: over maxPagesPerRun, or the host stopped. */
  deferred: number;
  blockedByRobots: number;
  errors: number;
  /** Set when the listing itself couldn't be read. */
  discoveryError: string | null;
}

export interface RunOptions {
  db: Db;
  curated: CuratedData;
  modules: SourceModule[];
  fetcher: PoliteFetcher;
  /**
   * YYYY-MM-DD or ISO. Absent: 14 days back on a source's first run (a bound on
   * discovery only), otherwise none. Only an explicit value baselines pages, and
   * only on a source's first run.
   */
  since?: string;
  /**
   * `--backfill`: fetch only never-fetched pages, newest first, up to
   * `backfillMax` per source; store their content but emit no candidates.
   */
  backfill?: boolean;
  backfillMax?: number;
  dryRun?: boolean;
  /** `--feed-only`: modules read only their feed (see `SourceContext.feedOnly`). */
  feedOnly?: boolean;
  /** Ids of watch modules that should run their optional discovery pass this run (`--github-search`). */
  forceDiscovery?: string[];
  now?: () => Date;
  log?: (message: string) => void;
}

/** Applies --source and the disabled switches; throws a clear message on an unknown or disabled id. */
export function selectSources(
  all: SourceModule[],
  requested: string[] | undefined,
  disabledEnv: string | undefined,
): SourceModule[] {
  const envDisabled = new Set(
    (disabledEnv ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
  const isEnabled = (m: SourceModule) => m.enabled && !envDisabled.has(m.id);
  if (!requested || requested.length === 0) return all.filter(isEnabled);

  const picked = new Set(requested.map((r) => r.trim().toLowerCase()));
  for (const id of picked) {
    const mod = all.find((m) => m.id === id);
    if (!mod) {
      throw new Error(
        `Unknown source "${id}". Known: ${all.map((m) => m.id).join(", ")}`,
      );
    }
    if (!isEnabled(mod)) {
      throw new Error(
        `Source "${id}" is disabled (module switch or SCRAPERS_DISABLED)`,
      );
    }
  }
  return all.filter((m) => picked.has(m.id));
}

function emptyStats(mod: SourceModule): SourceStats {
  return {
    id: mod.id,
    name: mod.name,
    discovered: 0,
    fetched: 0,
    unchanged: 0,
    changed: 0,
    new: 0,
    baselined: 0,
    deferred: 0,
    blockedByRobots: 0,
    errors: 0,
    discoveryError: null,
  };
}

function dedupe(refs: PageRef[]): PageRef[] {
  const byUrl = new Map<string, PageRef>();
  for (const ref of refs) {
    const prev = byUrl.get(ref.url);
    if (
      !prev ||
      (ref.remoteModified &&
        (!prev.remoteModified ||
          isLater(ref.remoteModified, prev.remoteModified)))
    ) {
      byUrl.set(ref.url, ref);
    }
  }
  return [...byUrl.values()];
}

/** Never fetched, or fetched only to be recorded as failed. Not a page whose answer is settled (404, empty extract). */
function isPending(row: TrackedPage): boolean {
  return (
    row.fetchedAt.getTime() === 0 &&
    !(
      row.httpStatus !== null &&
      (row.httpStatus === STATUS_EMPTY_EXTRACT || isDefinitive(row.httpStatus))
    )
  );
}

/**
 * Never-fetched work (no row, or a row without content that isn't settled)
 * before changed rows; then newest remote_modified first, ties and unknowns by
 * least recently checked.
 */
function priority(a: Queued, b: Queued): number {
  if (a.pending !== b.pending) return a.pending ? -1 : 1;
  const ra = a.ref.remoteModified
    ? Date.parse(a.ref.remoteModified)
    : -Infinity;
  const rb = b.ref.remoteModified
    ? Date.parse(b.ref.remoteModified)
    : -Infinity;
  if (ra !== rb) return rb > ra ? 1 : -1;
  return (
    (a.row?.checkedAt?.getTime() ?? 0) - (b.row?.checkedAt?.getTime() ?? 0)
  );
}

interface Queued {
  ref: PageRef;
  row?: TrackedPage;
  /** Nothing stored for it yet: deferred earlier, baselined, or failed transiently. */
  pending: boolean;
}

/** 404 and similar are answers about this URL; 403, 408, 429 and 5xx are about the moment. */
function isDefinitive(status: number): boolean {
  return status >= 400 && status < 500 && ![403, 408, 429].includes(status);
}

export async function runScrape(opts: RunOptions): Promise<SourceStats[]> {
  const { db, modules, fetcher } = opts;
  const clock = opts.now ?? (() => new Date());
  const log = opts.log ?? (() => {});
  const hinter = createHinter(opts.curated);
  const all: SourceStats[] = [];

  for (const mod of modules) {
    const stats = emptyStats(mod);
    all.push(stats);
    const { get, stats: fetchStats } = fetcher.forSource(mod.minIntervalMs);
    const tracked = loadTracked(db, mod.id);

    const firstRun = tracked.size === 0;
    const since =
      opts.since ??
      (firstRun
        ? new Date(clock().getTime() - FIRST_RUN_DAYS * DAY_MS).toISOString()
        : undefined);
    const sinceIso = toIso(since);
    const ctx = { fetch: get, since, feedOnly: opts.feedOnly, log };

    if (mod.watch && opts.backfill) {
      log(`[${mod.id}] not a page source, nothing to backfill`);
      continue;
    }
    if (mod.watch) {
      // The module decides change itself (see watch.ts); no page queue.
      log(`[${mod.id}] watching`);
      await runWatch({
        db,
        mod,
        stats,
        ctx,
        tracked,
        hinter,
        now: clock(),
        dryRun: opts.dryRun,
        forceDiscovery: opts.forceDiscovery?.includes(mod.id) ?? false,
      });
      stats.blockedByRobots = fetchStats.robotsBlocked;
      log(
        `[${mod.id}] discovered ${stats.discovered}, fetched ${stats.fetched}, new ${stats.new}, changed ${stats.changed}, unchanged ${stats.unchanged}, baselined ${stats.baselined}, deferred ${stats.deferred}, robots-blocked ${stats.blockedByRobots}, errors ${stats.errors}`,
      );
      continue;
    }

    log(
      `[${mod.id}] ${opts.backfill ? "backfill: " : ""}discovering${since ? ` (since ${since})` : ""}`,
    );

    let refs: PageRef[];
    try {
      refs = dedupe(await mod.discover(ctx));
    } catch (error) {
      stats.discoveryError =
        error instanceof Error ? error.message : String(error);
      stats.errors++;
      stats.blockedByRobots = fetchStats.robotsBlocked;
      log(`[${mod.id}] discovery failed: ${stats.discoveryError}`);
      continue;
    }
    stats.discovered = refs.length;

    // Baselining skips pages that were already live before the first run's
    // window. It is first-run only: once a source is tracked, an untracked page
    // is just one a cap deferred, and baselining it would lose it for good.
    const baselineIso = firstRun && opts.since ? sinceIso : undefined;
    const queue: Queued[] = [];
    for (const ref of refs) {
      const row = tracked.get(ref.url);
      const pending = !row || isPending(row);
      if (opts.backfill) {
        if (pending) queue.push({ ref, row, pending });
      } else if (!row) {
        if (
          baselineIso &&
          ref.remoteModified &&
          isLater(baselineIso, ref.remoteModified)
        ) {
          if (!opts.dryRun) {
            insertPage(db, {
              source: mod.id,
              url: ref.url,
              host: new URL(ref.url).host,
              title: ref.title,
              remoteModified: ref.remoteModified,
              checkedAt: clock(),
            });
          }
          stats.baselined++;
        } else {
          queue.push({ ref, pending });
        }
      } else if (
        !pending &&
        ref.remoteModified &&
        row.remoteModified &&
        !isLater(ref.remoteModified, row.remoteModified)
      ) {
        stats.unchanged++;
      } else {
        queue.push({ ref, row, pending });
      }
    }
    queue.sort(priority);

    const maxPages = opts.backfill
      ? (opts.backfillMax ?? DEFAULT_BACKFILL_MAX)
      : (mod.maxPagesPerRun ?? DEFAULT_MAX_PAGES_PER_RUN);
    const extract = mod.extract ?? extractHtml;
    let fetches = 0;

    /**
     * Records a failed page so failures are countable and visible to the next
     * run. A `settled` answer (404, empty extract) also stores the listing's
     * modified time, so the page waits for it to move; anything else leaves the
     * page pending or changed, to be tried again.
     */
    const recordFailure = (
      ref: PageRef,
      row: TrackedPage | undefined,
      now: Date,
      httpStatus: number,
      settled: boolean,
    ) => {
      if (opts.dryRun) return;
      const patch = {
        httpStatus,
        checkedAt: now,
        ...(settled ? { remoteModified: ref.remoteModified } : {}),
      };
      if (row) updatePage(db, row.id, patch);
      else {
        insertPage(db, {
          source: mod.id,
          url: ref.url,
          host: new URL(ref.url).host,
          title: ref.title,
          ...patch,
        });
      }
    };

    /** Fetches and stores `items`; returns the ones left because the host stopped. */
    const processQueue = async (items: Queued[]): Promise<Queued[]> => {
      for (let i = 0; i < items.length; i++) {
        const { ref, row } = items[i];
        const now = clock();
        let html = ref.body;
        let res: FetchResult | undefined;

        if (html === undefined) {
          if (fetches >= maxPages) {
            stats.deferred++;
            continue;
          }
          const conditional = row?.contentHash && !ref.fetchUrl;
          res = await get(
            ref.fetchUrl ?? ref.url,
            conditional
              ? {
                  etag: row.etag ?? undefined,
                  lastModified: row.lastModified ?? undefined,
                }
              : {},
          );
          if (res.outcome === "host-stopped") {
            log(
              `[${mod.id}] host stopped (${res.error}); ${items.length - i} pages pending`,
            );
            return items.slice(i);
          }
          if (res.outcome === "blocked-robots") continue;
          fetches++;
          stats.fetched++;

          if (res.outcome === "not-modified") {
            if (row && !opts.dryRun) {
              updatePage(db, row.id, {
                checkedAt: now,
                httpStatus: 304,
                remoteModified: ref.remoteModified,
              });
            }
            stats.unchanged++;
            continue;
          }
          if (res.outcome !== "ok") {
            stats.errors++;
            log(
              `[${mod.id}] ${ref.url}: ${res.outcome} ${res.status} ${res.error ?? ""}`,
            );
            recordFailure(
              ref,
              row,
              now,
              res.outcome === "error" ? STATUS_NETWORK_ERROR : res.status,
              isDefinitive(res.status),
            );
            continue;
          }
          html = res.text;
        }

        let ex;
        try {
          ex = extract(html, ref.url);
        } catch (error) {
          stats.errors++;
          log(`[${mod.id}] ${ref.url}: extract failed: ${String(error)}`);
          recordFailure(ref, row, now, STATUS_EMPTY_EXTRACT, true);
          continue;
        }
        if (!ex.text) {
          stats.errors++;
          log(
            `[${mod.id}] ${ref.url}: empty extract, recorded without content`,
          );
          recordFailure(ref, row, now, STATUS_EMPTY_EXTRACT, true);
          continue;
        }

        const title = ref.title || ex.title || null;
        const validators = ref.fetchUrl ? undefined : res;
        const common = {
          title,
          remoteModified:
            ref.remoteModified ??
            ex.remoteModified ??
            row?.remoteModified ??
            ref.published ??
            null,
          etag: validators
            ? (validators.headers.get("etag") ?? null)
            : undefined,
          lastModified: validators
            ? (validators.headers.get("last-modified") ?? null)
            : undefined,
          httpStatus: res?.status ?? 200,
          fetchedAt: now,
          checkedAt: now,
        };

        if (row?.contentHash === ex.hash) {
          if (!opts.dryRun) updatePage(db, row.id, common);
          stats.unchanged++;
          continue;
        }

        if (opts.backfill) {
          // Catching up on pages we never stored: keep the text, but they are
          // not changes, so no candidate and nothing for the weekly report.
          stats.new++;
          if (opts.dryRun) {
            log(`[${mod.id}] would store: ${ref.url}`);
            continue;
          }
          if (row) {
            updatePage(db, row.id, {
              ...common,
              contentHash: ex.hash,
              extract: ex.text,
              changedAt: now,
            });
          } else {
            insertPage(db, {
              source: mod.id,
              url: ref.url,
              host: new URL(ref.url).host,
              ...common,
              contentHash: ex.hash,
              extract: ex.text,
              changedAt: now,
            });
          }
          continue;
        }

        const hadContent = Boolean(row?.contentHash);
        const previous =
          hadContent && row ? (loadExtract(db, row.id) ?? "") : null;
        const diff = diffExtracts(previous, ex.text);
        const hints = hinter(title ?? "", ex.text);
        if (hadContent) stats.changed++;
        else stats.new++;
        if (opts.dryRun) {
          log(`[${mod.id}] would emit ${diff.kind}: ${ref.url}`);
          continue;
        }

        db.transaction((tx) => {
          const rowId = row
            ? (updatePage(tx, row.id, {
                ...common,
                contentHash: ex.hash,
                extract: ex.text,
                changedAt: now,
              }),
              row.id)
            : insertPage(tx, {
                source: mod.id,
                url: ref.url,
                host: new URL(ref.url).host,
                ...common,
                contentHash: ex.hash,
                extract: ex.text,
                changedAt: now,
              });
          insertCandidate(tx, {
            sourceRowId: rowId,
            gateHint: hints.gateHint,
            missionHint: hints.missionSlugs.length
              ? hints.missionSlugs.join(",")
              : null,
            changeKind: diff.kind,
            contentHash: ex.hash,
            diffSummary: JSON.stringify({
              headingsAdded: diff.headingsAdded,
              headingsRemoved: diff.headingsRemoved,
              paragraphsAdded: diff.paragraphsAdded,
              paragraphsRemoved: diff.paragraphsRemoved,
              snippets: diff.snippets,
            }),
            rawExtract: truncate(ex.text, RAW_EXTRACT_MAX),
            createdAt: now,
          });
        });
      }
      return [];
    };

    const stopped = await processQueue(queue);
    if (stopped.length > 0 && mod.fallback) {
      // Hosts stopped mid-run (403, repeated 5xx): let the module find another way in.
      let mapped: PageRef[] = [];
      try {
        mapped = await mod.fallback(
          ctx,
          stopped.map((q) => q.ref),
        );
      } catch (error) {
        log(`[${mod.id}] fallback failed: ${String(error)}`);
      }
      const queued = mapped.map((ref) => {
        const row = tracked.get(ref.url);
        return { ref, row, pending: !row || isPending(row) };
      });
      queued.sort(priority);
      if (opts.backfill) {
        // Backfill never touches a page that already has text, whatever the module maps.
        for (let i = queued.length - 1; i >= 0; i--) {
          if (!queued[i].pending) queued.splice(i, 1);
        }
      }
      const taken = new Set(mapped.map((r) => r.url));
      stats.deferred += stopped.filter((q) => !taken.has(q.ref.url)).length;
      log(
        `[${mod.id}] fallback found ${mapped.length} of ${stopped.length} pending pages`,
      );
      const stillStopped = await processQueue(queued);
      stats.deferred += stillStopped.length;
    } else {
      stats.deferred += stopped.length;
    }

    stats.blockedByRobots = fetchStats.robotsBlocked;
    log(
      `[${mod.id}] discovered ${stats.discovered}, fetched ${stats.fetched}, new ${stats.new}, changed ${stats.changed}, unchanged ${stats.unchanged}, baselined ${stats.baselined}, deferred ${stats.deferred}, robots-blocked ${stats.blockedByRobots}, errors ${stats.errors}`,
    );
  }
  return all;
}
