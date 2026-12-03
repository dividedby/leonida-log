import { eq, sql } from "drizzle-orm";
import {
  EDITIONS,
  isDiscoveryKind,
  type CuratedData,
  type Edition,
} from "../curated";
import type { Owns } from "../ownership";
import type { Db } from "./open";
import {
  CHARACTERS,
  MAX_STAT_LEVEL,
  SPOILER_MODES,
  STATS,
  THEMES,
  collectibleCounts,
  itemChecks,
  poiVisits,
  progress,
  searchMisses,
  statLevels,
  type Character,
  type SpoilerMode,
  type Stat,
  type Theme,
} from "./schema";

/**
 * A mission, item, collectible set or discovery point of interest id that
 * curated data doesn't contain (a service POI can't be marked, so it counts).
 */
export class UnknownRefError extends Error {
  constructor(
    kind: "mission" | "item" | "collectible set" | "point of interest",
    slug: string,
  ) {
    super(`Unknown ${kind}: ${slug}`);
    this.name = "UnknownRefError";
  }
}

/** A value outside an enum or range the schema allows. */
export class InvalidValueError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidValueError";
  }
}

/** A new search-miss key is inserted only while the table holds fewer rows (ADR 0020). */
export const MAX_SEARCH_MISS_ROWS = 2000;

export interface Progress {
  currentMission: string | null;
  spoilerMode: SpoilerMode;
  theme: Theme;
  owns: Owns;
}

export interface StatLevel {
  character: Character;
  stat: Stat;
  level: number;
}

function oneOf<T extends string>(
  label: string,
  allowed: readonly T[],
  value: string,
): T {
  if (!(allowed as readonly string[]).includes(value)) {
    throw new InvalidValueError(`Invalid ${label}: ${value}`);
  }
  return value as T;
}

/**
 * The app's data access. Mission and item slugs are checked against curated
 * data before anything is written (curated ids have no FK). The clock is an
 * optional argument, never read at module level.
 */
export function createRepository(db: Db, curated: CuratedData) {
  const missionSlugs = new Set(curated.missions.map((m) => m.slug));
  // Optional missions are derived checklist rows, Fitness challenges are
  // training entries, trophies are earned by hand and collectible spots are
  // found by hand (ADR 0023); all are ticked like items, under one key space.
  // Whether one is visible is the caller's check (isTickable): this layer
  // doesn't know the current mission.
  const itemIds = new Set([
    ...curated.items.map((i) => i.id),
    ...curated.optionalMissions.map((o) => o.slug),
    ...curated.training.challenges.map((c) => c.id),
    ...curated.trophies.map((t) => t.id),
    ...curated.collectibles.flatMap((s) => (s.spots ?? []).map((p) => p.id)),
  ]);

  const setTotals = new Map(curated.collectibles.map((s) => [s.id, s.total]));

  // Only discovery POIs are marked found (ADR 0018). Whether one is visible is
  // the caller's check (isPoiMarkable).
  const discoveryPoiIds = new Set(
    curated.pois.filter((p) => isDiscoveryKind(p.kind)).map((p) => p.id),
  );

  function upsertProgress(
    patch: Partial<typeof progress.$inferInsert>,
    now: Date = new Date(),
  ): void {
    db.insert(progress)
      .values({ id: 1, ...patch, updatedAt: now })
      .onConflictDoUpdate({
        target: progress.id,
        set: { ...patch, updatedAt: now },
      })
      .run();
  }

  return {
    getProgress(): Progress {
      const row = db.select().from(progress).where(eq(progress.id, 1)).get();
      return {
        currentMission: row?.currentMission ?? null,
        spoilerMode: row?.spoilerMode ?? "safe",
        theme: row?.theme ?? "system",
        owns: {
          ultimate: row?.ownsUltimate ?? false,
          "gta-plus": row?.ownsGtaPlus ?? false,
        },
      };
    },

    setCurrentMission(slug: string, now?: Date): void {
      if (!missionSlugs.has(slug)) throw new UnknownRefError("mission", slug);
      upsertProgress({ currentMission: slug }, now);
    },

    setSpoilerMode(mode: SpoilerMode, now?: Date): void {
      upsertProgress(
        { spoilerMode: oneOf("spoiler mode", SPOILER_MODES, mode) },
        now,
      );
    },

    setTheme(theme: Theme, now?: Date): void {
      upsertProgress({ theme: oneOf("theme", THEMES, theme) }, now);
    },

    /** Whether the player owns an edition (ADR 0021); others and the mission are untouched. */
    setOwns(edition: Edition, owned: boolean, now?: Date): void {
      oneOf("edition", EDITIONS, edition);
      if (typeof owned !== "boolean") {
        throw new InvalidValueError(`Invalid ownership: ${String(owned)}`);
      }
      upsertProgress(
        edition === "ultimate"
          ? { ownsUltimate: owned }
          : { ownsGtaPlus: owned },
        now,
      );
    },

    checkedItemIds(): Set<string> {
      return new Set(
        db
          .select({ id: itemChecks.itemId })
          .from(itemChecks)
          .all()
          .map((r) => r.id),
      );
    },

    /** Flips the check and returns the new state. */
    toggleItem(itemId: string, now: Date = new Date()): boolean {
      if (!itemIds.has(itemId)) throw new UnknownRefError("item", itemId);
      return db.transaction((tx) => {
        const removed = tx
          .delete(itemChecks)
          .where(eq(itemChecks.itemId, itemId))
          .returning()
          .all();
        if (removed.length > 0) return false;
        tx.insert(itemChecks).values({ itemId, checkedAt: now }).run();
        return true;
      });
    },

    /** Idempotent, so a repeated or out-of-order form submit can't flip the state. */
    setItemChecked(
      itemId: string,
      checked: boolean,
      now: Date = new Date(),
    ): void {
      if (!itemIds.has(itemId)) throw new UnknownRefError("item", itemId);
      if (checked) {
        db.insert(itemChecks)
          .values({ itemId, checkedAt: now })
          .onConflictDoNothing()
          .run();
      } else {
        db.delete(itemChecks).where(eq(itemChecks.itemId, itemId)).run();
      }
    },

    getStatLevels(): StatLevel[] {
      return db
        .select({
          character: statLevels.character,
          stat: statLevels.stat,
          level: statLevels.level,
        })
        .from(statLevels)
        .all();
    },

    setStatLevel(
      character: Character,
      stat: Stat,
      level: number,
      now: Date = new Date(),
    ): void {
      oneOf("character", CHARACTERS, character);
      oneOf("stat", STATS, stat);
      if (!Number.isInteger(level) || level < 0 || level > MAX_STAT_LEVEL) {
        throw new InvalidValueError(
          `Invalid stat level: ${level} (0-${MAX_STAT_LEVEL})`,
        );
      }
      db.insert(statLevels)
        .values({ character, stat, level, updatedAt: now })
        .onConflictDoUpdate({
          target: [statLevels.character, statLevels.stat],
          set: { level, updatedAt: now },
        })
        .run();
    },

    /** Stored counts by set id, hidden sets and orphans included: the caller gates and clamps. */
    collectibleCounts(): Map<string, number> {
      return new Map(
        db
          .select({
            id: collectibleCounts.setId,
            found: collectibleCounts.found,
          })
          .from(collectibleCounts)
          .all()
          .map((r) => [r.id, r.found]),
      );
    },

    /**
     * Sets a collectible set's found count to a target value, 0 included, so a
     * repeat is idempotent. Whether the set is visible is the caller's check
     * (isSetCountable); the upper bound is the set's total, checked here since
     * the table only has found >= 0.
     */
    setCollectibleCount(
      setId: string,
      found: number,
      now: Date = new Date(),
    ): void {
      const total = setTotals.get(setId);
      if (total === undefined) {
        throw new UnknownRefError("collectible set", setId);
      }
      if (!Number.isInteger(found) || found < 0 || found > total) {
        throw new InvalidValueError(
          `Invalid collectible count: ${found} (0-${total})`,
        );
      }
      db.insert(collectibleCounts)
        .values({ setId, found, updatedAt: now })
        .onConflictDoUpdate({
          target: collectibleCounts.setId,
          set: { found, updatedAt: now },
        })
        .run();
    },

    /** Found POI ids, hidden POIs and orphan ids included: the caller gates. */
    poiVisits(): Set<string> {
      return new Set(
        db
          .select({ id: poiVisits.poiId })
          .from(poiVisits)
          .all()
          .map((r) => r.id),
      );
    },

    /**
     * Sets a discovery POI's mark to a target state, so a repeat is idempotent
     * and a re-mark keeps the first `found_at`. Unmarking deletes the row.
     * Whether the POI is visible is the caller's check (isPoiMarkable).
     */
    setPoiFound(poiId: string, found: boolean, now: Date = new Date()): void {
      if (!discoveryPoiIds.has(poiId)) {
        throw new UnknownRefError("point of interest", poiId);
      }
      if (found) {
        db.insert(poiVisits)
          .values({ poiId, foundAt: now })
          .onConflictDoNothing()
          .run();
      } else {
        db.delete(poiVisits).where(eq(poiVisits.poiId, poiId)).run();
      }
    },

    /**
     * Counts a search that found nothing (ADR 0020). Write only: nothing in the
     * app reads the table, so the log can't be an oracle. `query` is the
     * normalised key (missKey) and `today` a UTC `YYYY-MM-DD`. One statement:
     * an existing key always counts, a new key is inserted only while the table
     * is under the row cap.
     */
    recordSearchMiss(query: string, today: string): void {
      db.run(sql`
        insert into ${searchMisses} (${sql.identifier(searchMisses.query.name)}, ${sql.identifier(searchMisses.count.name)}, ${sql.identifier(searchMisses.lastSeen.name)})
        select ${query}, 1, ${today}
        where exists (select 1 from ${searchMisses} where ${searchMisses.query} = ${query})
          or (select count(*) from ${searchMisses}) < ${MAX_SEARCH_MISS_ROWS}
        on conflict (${sql.identifier(searchMisses.query.name)}) do update
          set count = ${searchMisses.count} + 1, last_seen = excluded.last_seen
      `);
    },
  };
}

export type Repository = ReturnType<typeof createRepository>;
