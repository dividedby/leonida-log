import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CACHE_PREFIX,
  PAGES_CACHE,
  STATIC_CACHE,
} from "@/lib/offline/sw-types";
import { syncWorker } from "./syncWorker";

function fakeContainer(
  registrations: { unregister: () => Promise<boolean> }[],
) {
  return {
    register: vi.fn(async () => ({})),
    getRegistrations: vi.fn(async () => registrations),
  };
}

function fakeCaches(names: string[]) {
  return {
    keys: vi.fn(async () => names),
    delete: vi.fn(async () => true),
  };
}

const CLEARING = [
  ["killed in production", { production: true, killed: true }],
  [
    "not production (a worker left by `pnpm start`)",
    { production: false, killed: false },
  ],
  ["neither", { production: false, killed: true }],
] as const;

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

describe("syncWorker", () => {
  it("registers /sw.js at the root, bypassing the HTTP cache, in production when not killed, and deletes no cache", async () => {
    const container = fakeContainer([]);
    const caches = fakeCaches(["leonida-pages-v1"]);
    await syncWorker(container, { production: true, killed: false }, caches);
    expect(container.register).toHaveBeenCalledExactlyOnceWith("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
    expect(container.getRegistrations).not.toHaveBeenCalled();
    expect(caches.delete).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it.each(CLEARING)(
    "unregisters every registration and registers nothing: %s",
    async (_name, mode) => {
      const unregister = [vi.fn(async () => true), vi.fn(async () => true)];
      const container = fakeContainer(
        unregister.map((fn) => ({ unregister: fn })),
      );
      await syncWorker(container, mode, fakeCaches([]));
      expect(container.register).not.toHaveBeenCalled();
      for (const fn of unregister) expect(fn).toHaveBeenCalledOnce();
      expect(warn).not.toHaveBeenCalled();
    },
  );

  it.each(CLEARING)(
    "deletes only the leonida- caches: %s",
    async (_name, mode) => {
      const caches = fakeCaches([
        "leonida-pages-v1",
        "other-cache",
        "leonida-static-v1",
        "not-leonida-x",
      ]);
      await syncWorker(fakeContainer([]), mode, caches);
      expect(caches.delete).toHaveBeenCalledTimes(2);
      expect(caches.delete).toHaveBeenCalledWith("leonida-pages-v1");
      expect(caches.delete).toHaveBeenCalledWith("leonida-static-v1");
      expect(warn).not.toHaveBeenCalled();
    },
  );

  it("warns once, without throwing, when there is no serviceWorker", async () => {
    await expect(
      syncWorker(undefined, { production: true, killed: false }, undefined),
    ).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledOnce();
  });

  it("warns once, without throwing, when register rejects", async () => {
    const container = fakeContainer([]);
    container.register.mockRejectedValue(new Error("SecurityError"));
    await expect(
      syncWorker(container, { production: true, killed: false }, undefined),
    ).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledOnce();
  });

  it("warns once, without throwing, when an unregister rejects, and still tries the rest and the caches", async () => {
    const second = vi.fn(async () => true);
    const container = fakeContainer([
      { unregister: vi.fn(async () => Promise.reject(new Error("nope"))) },
      { unregister: second },
    ]);
    const caches = fakeCaches(["leonida-pages-v1"]);
    await expect(
      syncWorker(container, { production: false, killed: false }, caches),
    ).resolves.toBeUndefined();
    expect(second).toHaveBeenCalledOnce();
    expect(caches.delete).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledOnce();
  });

  it("warns once, and still clears the caches, when getRegistrations rejects", async () => {
    const container = fakeContainer([]);
    container.getRegistrations.mockRejectedValue(new Error("nope"));
    const caches = fakeCaches(["leonida-pages-v1"]);
    await syncWorker(container, { production: false, killed: true }, caches);
    expect(caches.delete).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledOnce();
  });

  it("warns once, without throwing, when a cache delete rejects, and still tries the rest", async () => {
    const caches = fakeCaches(["leonida-pages-v1", "leonida-static-v1"]);
    caches.delete.mockRejectedValueOnce(new Error("nope"));
    await expect(
      syncWorker(fakeContainer([]), { production: true, killed: true }, caches),
    ).resolves.toBeUndefined();
    expect(caches.delete).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledOnce();
  });

  it("warns once, after unregistering, when there is no Cache Storage to clear", async () => {
    const unregister = vi.fn(async () => true);
    await syncWorker(
      fakeContainer([{ unregister }]),
      { production: false, killed: false },
      undefined,
    );
    expect(unregister).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledOnce();
  });
});

// The kill path wipes by prefix, so every cache the worker owns must carry it.
it.each([PAGES_CACHE, STATIC_CACHE])("%s is wiped by the kill path", (name) => {
  expect(name.startsWith(CACHE_PREFIX)).toBe(true);
});
