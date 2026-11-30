import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// renderToStaticMarkup never runs effects, so capture the ones components ask for.
const effects = vi.hoisted(
  () => [] as { run: () => void | (() => void); deps?: unknown[] }[],
);
const kill = vi.hoisted(() => ({ SW_KILLED: false }));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useEffect: (run: () => void, deps?: unknown[]) => effects.push({ run, deps }),
}));
vi.mock("@/lib/offline/kill-switch", () => kill);

const { RegisterWorker } = await import("./RegisterWorker");

const container = {
  register: vi.fn(async () => ({})),
  getRegistrations: vi.fn(
    async () => [] as { unregister: () => Promise<boolean> }[],
  ),
};

const cacheStorage = {
  keys: vi.fn(async () => ["leonida-pages-v1", "other"]),
  delete: vi.fn(async () => true),
};

beforeEach(() => {
  effects.length = 0;
  cacheStorage.keys.mockClear();
  cacheStorage.delete.mockClear();
  vi.stubGlobal("caches", cacheStorage);
  kill.SW_KILLED = false;
  container.register.mockClear();
  container.getRegistrations.mockClear();
  vi.stubGlobal("navigator", { serviceWorker: container });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/** Render once and run the mount effect, as React does after commit. */
function mount() {
  expect(renderToStaticMarkup(<RegisterWorker />)).toBe("");
  expect(effects).toHaveLength(1);
  expect(effects[0].deps).toEqual([]);
  effects[0].run();
}

describe("RegisterWorker", () => {
  it("registers the worker on mount in a production build", () => {
    vi.stubEnv("NODE_ENV", "production");
    mount();
    expect(container.register).toHaveBeenCalledExactlyOnceWith("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
  });

  it("registers nothing and clears old registrations and caches outside production", async () => {
    vi.stubEnv("NODE_ENV", "development");
    mount();
    expect(container.register).not.toHaveBeenCalled();
    expect(container.getRegistrations).toHaveBeenCalledOnce();
    await vi.waitFor(() =>
      expect(cacheStorage.delete).toHaveBeenCalledExactlyOnceWith(
        "leonida-pages-v1",
      ),
    );
  });

  it("registers nothing and clears registrations when the kill flag is set", () => {
    vi.stubEnv("NODE_ENV", "production");
    kill.SW_KILLED = true;
    mount();
    expect(container.register).not.toHaveBeenCalled();
    expect(container.getRegistrations).toHaveBeenCalledOnce();
  });

  it("warns and renders nothing where the browser has no serviceWorker", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("navigator", {});
    vi.stubEnv("NODE_ENV", "production");
    expect(() => mount()).not.toThrow();
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});
