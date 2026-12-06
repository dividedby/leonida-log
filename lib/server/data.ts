import "server-only";
import { loadCurated } from "../curated-load";
import type { CuratedData } from "../curated";
import { getDb } from "../db/client";
import { createRepository, type Repository } from "../db/repository";
import { ownedCurated } from "../ownership";

// Survives Next dev HMR, which re-evaluates modules. Curated data is read
// once per process: a YAML change needs a restart (a deploy replaces it).
const globalForData = globalThis as {
  __leonidaCurated?: CuratedData;
  __leonidaRepository?: Repository;
};

/**
 * Everything curated, owned or not. Only the repository uses it: stored ticks
 * validate against every id. Screens use getCurated.
 */
export function getBaseCurated(): CuratedData {
  return (globalForData.__leonidaCurated ??= loadCurated());
}

/**
 * The curated data this player sees: entries that need an edition they don't
 * own are removed (ADR 0021). Reads the stored ownership per call, so a change
 * applies on the next render. Needs the database.
 */
export function getCurated(): CuratedData {
  return ownedCurated(getBaseCurated(), getRepository().getProgress().owns);
}

export function getRepository(): Repository {
  return (globalForData.__leonidaRepository ??= createRepository(
    getDb(),
    getBaseCurated(),
  ));
}
