export interface WorkerContainer {
  register(
    url: string,
    options: { scope: string; updateViaCache: "none" },
  ): Promise<unknown>;
  getRegistrations(): Promise<readonly { unregister(): Promise<boolean> }[]>;
}

export interface CacheStorageLike {
  keys(): Promise<string[]>;
  delete(name: string): Promise<boolean>;
}

/** Every cache the worker creates starts with this (lib/offline/sw-types.ts). */
const CACHE_PREFIX = "leonida-";

async function settle(tasks: Promise<unknown>[]): Promise<boolean> {
  const results = await Promise.allSettled(tasks);
  return results.every((result) => result.status === "fulfilled");
}

/**
 * Brings the browser's worker registrations in line with the build: register
 * `/sw.js` in a production build unless the kill flag is set. Otherwise
 * unregister every registration and delete every `leonida-*` cache: the page
 * unregisters first, so a killed worker may never activate to wipe its own
 * caches, and a worker left on localhost by `pnpm start` leaves caches behind.
 * Never throws; any failure is one console warning (ADR 0013).
 */
export async function syncWorker(
  container: WorkerContainer | undefined,
  { production, killed }: { production: boolean; killed: boolean },
  cacheStorage: CacheStorageLike | undefined,
): Promise<void> {
  if (!container) {
    console.warn("Offline reading is unavailable: no service worker support.");
    return;
  }
  let ok = true;
  try {
    if (production && !killed) {
      await container.register("/sw.js", {
        scope: "/",
        updateViaCache: "none",
      });
      return;
    }
    // Independent steps: a failure in one must not skip the other.
    try {
      const registrations = await container.getRegistrations();
      ok = await settle(
        registrations.map((registration) => registration.unregister()),
      );
    } catch {
      ok = false;
    }
    try {
      if (!cacheStorage) throw new Error("no Cache Storage");
      const names = (await cacheStorage.keys()).filter((name) =>
        name.startsWith(CACHE_PREFIX),
      );
      ok = (await settle(names.map((name) => cacheStorage.delete(name)))) && ok;
    } catch {
      ok = false;
    }
    if (!ok) console.warn("Clearing the offline worker failed.");
  } catch (error) {
    console.warn("Service worker registration failed.", error);
  }
}
