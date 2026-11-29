import { redirect } from "next/navigation";
import { describe, expect, it, vi } from "vitest";
import { guardAction } from "./guard";
import { getSnapshot, setOffline } from "./store";

type Deps = NonNullable<Parameters<typeof guardAction>[1]>;

const setup = (overrides: Partial<Deps> = {}) => {
  const deps = {
    isOffline: vi.fn(() => false),
    markOffline: vi.fn(),
    fetch: vi.fn(),
    reload: vi.fn(),
    ...overrides,
  };
  return {
    deps,
    run: (action: () => void | Promise<void>) => guardAction(action, deps),
  };
};

// What Next throws for a redirect() inside a server action, caught from the real one.
const nextRedirect = (() => {
  try {
    redirect("/checklist");
  } catch (error) {
    return error;
  }
  throw new Error("redirect() did not throw");
})();

const networkError = () => new TypeError("Failed to fetch");
const probe = (type: ResponseType, ok = true) => ({ type, ok }) as Response;

describe("guardAction", () => {
  it("runs the action when online", async () => {
    const { run } = setup();
    const action = vi.fn();
    await run(action);
    expect(action).toHaveBeenCalledTimes(1);
  });

  it("does not call the action when already offline", async () => {
    const { run, deps } = setup({ isOffline: vi.fn(() => true) });
    const action = vi.fn();
    await run(action);
    expect(action).not.toHaveBeenCalled();
    expect(deps.fetch).not.toHaveBeenCalled();
  });

  it("rethrows Next's redirect error untouched, with no probe", async () => {
    const { run, deps } = setup();
    await expect(
      run(() => {
        throw nextRedirect;
      }),
    ).rejects.toBe(nextRedirect);
    expect(deps.fetch).not.toHaveBeenCalled();
  });

  it("pins the redirect digest Next throws", () => {
    expect((nextRedirect as { digest: string }).digest).toMatch(
      /^NEXT_REDIRECT;/,
    );
  });

  it("marks the store offline and swallows the error when the probe fails too", async () => {
    const { run, deps } = setup({
      fetch: vi.fn().mockRejectedValue(networkError()),
    });
    await expect(
      run(() => Promise.reject(networkError())),
    ).resolves.toBeUndefined();
    expect(deps.markOffline).toHaveBeenCalledTimes(1);
    expect(deps.reload).not.toHaveBeenCalled();
    expect(deps.fetch).toHaveBeenCalledWith("/api/health", {
      redirect: "manual",
      cache: "no-store",
    });
  });

  it("reloads to the login when the probe is an opaque redirect (Access session expired)", async () => {
    const { run, deps } = setup({
      fetch: vi.fn().mockResolvedValue(probe("opaqueredirect", false)),
    });
    await expect(
      run(() => Promise.reject(networkError())),
    ).resolves.toBeUndefined();
    expect(deps.reload).toHaveBeenCalledTimes(1);
    expect(deps.markOffline).not.toHaveBeenCalled();
  });

  it("rethrows the original error when the probe answers OK: the network is fine", async () => {
    const error = networkError();
    const { run, deps } = setup({
      fetch: vi.fn().mockResolvedValue(probe("basic")),
    });
    await expect(run(() => Promise.reject(error))).rejects.toBe(error);
    expect(deps.markOffline).not.toHaveBeenCalled();
    expect(deps.reload).not.toHaveBeenCalled();
  });

  it("rethrows any other error without probing", async () => {
    const error = new Error("boom");
    const { run, deps } = setup();
    await expect(run(() => Promise.reject(error))).rejects.toBe(error);
    expect(deps.fetch).not.toHaveBeenCalled();
  });
});

describe("a tick as the signal drops", () => {
  it("settles without an error, so the box reverts, and the banner's store goes offline", async () => {
    vi.stubGlobal("window", new EventTarget());
    vi.stubGlobal("navigator", { onLine: true });
    vi.stubGlobal("document", {
      documentElement: { hasAttribute: () => false },
    });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(networkError()));
    try {
      expect(getSnapshot()).toBe(false);
      await expect(
        guardAction(() => Promise.reject(networkError())),
      ).resolves.toBeUndefined();
      expect(getSnapshot()).toBe(true);
    } finally {
      setOffline(false);
      vi.unstubAllGlobals();
    }
  });
});
