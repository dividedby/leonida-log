import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { syncWorker } from "./syncWorker";

function fakeContainer(
  registrations: { unregister: () => Promise<boolean> }[],
) {
  return {
    register: vi.fn(async () => ({})),
    getRegistrations: vi.fn(async () => registrations),
  };
}

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

describe("syncWorker", () => {
  it("registers /sw.js at the root, bypassing the HTTP cache, in production when not killed", async () => {
    const container = fakeContainer([]);
    await syncWorker(container, { production: true, killed: false });
    expect(container.register).toHaveBeenCalledExactlyOnceWith("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
    expect(container.getRegistrations).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it.each([
    ["killed in production", { production: true, killed: true }],
    [
      "not production (a worker left by `pnpm start`)",
      { production: false, killed: false },
    ],
    ["neither", { production: false, killed: true }],
  ])(
    "unregisters every registration and registers nothing: %s",
    async (_name, mode) => {
      const unregister = [vi.fn(async () => true), vi.fn(async () => true)];
      const container = fakeContainer(
        unregister.map((fn) => ({ unregister: fn })),
      );
      await syncWorker(container, mode);
      expect(container.register).not.toHaveBeenCalled();
      for (const fn of unregister) expect(fn).toHaveBeenCalledOnce();
      expect(warn).not.toHaveBeenCalled();
    },
  );

  it("warns once, without throwing, when there is no serviceWorker", async () => {
    await expect(
      syncWorker(undefined, { production: true, killed: false }),
    ).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledOnce();
  });

  it("warns once, without throwing, when register rejects", async () => {
    const container = fakeContainer([]);
    container.register.mockRejectedValue(new Error("SecurityError"));
    await expect(
      syncWorker(container, { production: true, killed: false }),
    ).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledOnce();
  });

  it("warns once, without throwing, when an unregister rejects, and still tries the rest", async () => {
    const second = vi.fn(async () => true);
    const container = fakeContainer([
      { unregister: vi.fn(async () => Promise.reject(new Error("nope"))) },
      { unregister: second },
    ]);
    await expect(
      syncWorker(container, { production: false, killed: false }),
    ).resolves.toBeUndefined();
    expect(second).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledOnce();
  });

  it("warns once when getRegistrations rejects", async () => {
    const container = fakeContainer([]);
    container.getRegistrations.mockRejectedValue(new Error("nope"));
    await syncWorker(container, { production: false, killed: true });
    expect(warn).toHaveBeenCalledOnce();
  });
});
