import { afterEach, describe, expect, it, vi } from "vitest";
import { FakeCaches } from "./fake-cache";
import {
  deferred,
  doc,
  flush,
  ORIGIN,
  request,
  response,
  stampOf,
} from "./fixtures";
import * as handlerModule from "./handler";
import {
  PAGES_CACHE,
  STATIC_CACHE,
  type FetchEventLike,
  type WorkerScope,
} from "./sw-types";
import { wireWorker } from "./wire";

// Lets one test stand in for the handler while the rest use the real one.
vi.mock("./handler", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./handler")>();
  return { ...actual, createHandler: vi.fn(actual.createHandler) };
});

const A = stampOf(1);
const FALLBACK = "<!doctype html><title>offline</title>not saved";

type Listener = (event: never) => void;
interface FakeClient {
  url: string;
  navigate: (url: string) => Promise<unknown>;
}

function fakeScope(options: { clients?: FakeClient[] } = {}) {
  const listeners = new Map<string, Listener>();
  const caches = new FakeCaches();
  const log: string[] = [];
  const server: { respond: (req: unknown) => Response | Promise<Response> } = {
    respond: () => {
      throw new TypeError("Failed to fetch");
    },
  };
  const networkCalls: string[] = [];
  const scope: WorkerScope = {
    location: { origin: ORIGIN },
    caches,
    registration: {
      unregister: async () => {
        log.push("unregister");
        return true;
      },
    },
    clients: {
      claim: async () => {
        log.push("claim");
      },
      matchAll: async () => options.clients ?? [],
    },
    skipWaiting: async () => {
      log.push("skipWaiting");
    },
    fetch: async (req) => {
      networkCalls.push(req.url);
      return server.respond(req);
    },
    addEventListener: (type, listener) => {
      listeners.set(type, listener as Listener);
    },
  };
  return { scope, listeners, caches, log, server, networkCalls };
}

function dispatchFetch(
  listeners: Map<string, Listener>,
  req: ReturnType<typeof request>,
) {
  const waits: Promise<unknown>[] = [];
  let responded: Promise<Response> | null = null;
  const event: FetchEventLike = {
    request: req as unknown as Request,
    respondWith: (r) => {
      responded = Promise.resolve(r);
    },
    waitUntil: (p) => {
      waits.push(p);
    },
  };
  (listeners.get("fetch") as unknown as (e: FetchEventLike) => void)(event);
  return { responded: responded as Promise<Response> | null, waits };
}

function dispatchLifecycle(listeners: Map<string, Listener>, type: string) {
  const waits: Promise<unknown>[] = [];
  const event = { waitUntil: (p: Promise<unknown>) => waits.push(p) };
  (listeners.get(type) as unknown as (e: typeof event) => void)(event);
  return waits;
}

function dispatchMessage(listeners: Map<string, Listener>, data: unknown) {
  const waits: Promise<unknown>[] = [];
  const event = { data, waitUntil: (p: Promise<unknown>) => waits.push(p) };
  (listeners.get("message") as unknown as (e: typeof event) => void)(event);
  return waits;
}

async function isPending(promise: Promise<unknown>): Promise<boolean> {
  let done = false;
  void promise.then(
    () => (done = true),
    () => (done = true),
  );
  await flush();
  return !done;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("wireWorker, normal mode", () => {
  it("registers install, activate, fetch and message", () => {
    const { scope, listeners } = fakeScope();
    wireWorker(scope, { killed: false, fallbackHtml: FALLBACK });
    expect([...listeners.keys()].sort()).toEqual([
      "activate",
      "fetch",
      "install",
      "message",
    ]);
  });

  it("install skips waiting, inside waitUntil", async () => {
    const { scope, listeners, log } = fakeScope();
    wireWorker(scope, { killed: false, fallbackHtml: FALLBACK });
    const waits = dispatchLifecycle(listeners, "install");
    await Promise.all(waits);
    expect(waits).toHaveLength(1);
    expect(log).toEqual(["skipWaiting"]);
  });

  it("activate deletes unknown caches only, then claims, inside waitUntil", async () => {
    const { scope, listeners, caches, log } = fakeScope();
    await caches.open(PAGES_CACHE);
    await caches.open(STATIC_CACHE);
    await caches.open("leonida-pages-v0");
    await caches.open("something-else");
    wireWorker(scope, { killed: false, fallbackHtml: FALLBACK });
    const waits = dispatchLifecycle(listeners, "activate");
    expect(waits).toHaveLength(1);
    await Promise.all(waits);
    expect((await caches.keys()).sort()).toEqual([PAGES_CACHE, STATIC_CACHE]);
    expect(log).toEqual(["claim"]);
  });

  it("activate still claims when a cache cannot be deleted", async () => {
    const { scope, listeners, caches, log } = fakeScope();
    await caches.open("old");
    caches.delete = async () => {
      throw new Error("storage error");
    };
    wireWorker(scope, { killed: false, fallbackHtml: FALLBACK });
    await Promise.all(dispatchLifecycle(listeners, "activate"));
    expect(log).toEqual(["claim"]);
  });

  describe("requests the worker does not own", () => {
    it.each([
      ["an API route", request("/api/health", { mode: "cors" })],
      ["the worker file", request("/sw.js")],
      ["an Access path", request("/cdn-cgi/access/authorized")],
      [
        "a cross-origin navigation",
        request("/x", { origin: "https://other.example" }),
      ],
      ["an RSC fetch", request("/checklist", { headers: { rsc: "1" } })],
      ["a subresource fetch", request("/data.json", { mode: "cors" })],
      ["a non-GET", request("/checklist", { method: "PUT" })],
      ["an image", request("/_next/image?url=x", { mode: "no-cors" })],
    ])("%s gets no respondWith, no waitUntil and no fetch", async (_n, req) => {
      const { scope, listeners, networkCalls } = fakeScope();
      wireWorker(scope, { killed: false, fallbackHtml: FALLBACK });
      const { responded, waits } = dispatchFetch(listeners, req);
      await flush();
      expect(responded).toBeNull();
      expect(waits).toHaveLength(0);
      expect(networkCalls).toEqual([]);
    });

    it("a request whose URL cannot be parsed gets no respondWith", () => {
      const { scope, listeners } = fakeScope();
      wireWorker(scope, { killed: false, fallbackHtml: FALLBACK });
      const bad = { ...request("/x"), url: "not a url" };
      const { responded, waits } = dispatchFetch(listeners, bad);
      expect(responded).toBeNull();
      expect(waits).toHaveLength(0);
    });
  });

  describe("an owned request, against the real handler", () => {
    it("answers a navigation with the network response and saves the page", async () => {
      const { scope, listeners, caches, server } = fakeScope();
      wireWorker(scope, { killed: false, fallbackHtml: FALLBACK });
      const res = response(doc(A), "/checklist");
      server.respond = () => res;
      const { responded, waits } = dispatchFetch(
        listeners,
        request("/checklist"),
      );
      expect(await responded).toBe(res);
      await Promise.all(waits);
      const pages = await caches.open(PAGES_CACHE);
      expect(await pages.match(ORIGIN + "/checklist")).toBeDefined();
    });

    it("keeps the worker alive until the save after the response is done", async () => {
      const { scope, listeners, caches, server } = fakeScope();
      wireWorker(scope, { killed: false, fallbackHtml: FALLBACK });
      const network = deferred<Response>();
      server.respond = () => network.promise;
      const { responded, waits } = dispatchFetch(
        listeners,
        request("/checklist"),
      );
      expect(waits).toHaveLength(1);
      await flush();
      // Nothing is settled while the network is still out.
      expect(await isPending(waits[0])).toBe(true);

      network.resolve(response(doc(A), "/checklist"));
      await responded;
      await waits[0];
      const pages = await caches.open(PAGES_CACHE);
      expect(await pages.match(ORIGIN + "/checklist")).toBeDefined();
    });

    it("serves the saved copy on a network failure and the not-saved page otherwise", async () => {
      const { scope, listeners, server } = fakeScope();
      wireWorker(scope, { killed: false, fallbackHtml: FALLBACK });
      server.respond = () => response(doc(A), "/checklist");
      const online = dispatchFetch(listeners, request("/checklist"));
      await online.responded;
      await Promise.all(online.waits);

      server.respond = () => {
        throw new TypeError("Failed to fetch");
      };
      const saved = dispatchFetch(listeners, request("/checklist"));
      const savedRes = await saved.responded!;
      expect(savedRes.status).toBe(200);
      expect(await savedRes.text()).toContain("<html data-offline");

      const unsaved = dispatchFetch(listeners, request("/map"));
      const unsavedRes = await unsaved.responded!;
      expect(unsavedRes.status).toBe(503);
      expect(await unsavedRes.text()).toBe(FALLBACK);
      await Promise.all([...saved.waits, ...unsaved.waits]);
    });

    it("a saved page opened by a message is fetched after the debounce, and the worker stays alive for it", async () => {
      vi.useFakeTimers({ toFake: ["setTimeout", "Date"] });
      const { scope, listeners, caches, server, networkCalls } = fakeScope();
      wireWorker(scope, { killed: false, fallbackHtml: FALLBACK });
      server.respond = () => response(doc(A), "/checklist");

      const waits = dispatchMessage(listeners, {
        type: "opened",
        url: ORIGIN + "/checklist",
        stamp: A.raw,
      });
      expect(waits).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(100);
      expect(networkCalls).toEqual([]);
      expect(await isPending(waits[0])).toBe(true);

      await vi.advanceTimersByTimeAsync(200);
      await waits[0];
      expect(networkCalls).toEqual([ORIGIN + "/checklist"]);
      const pages = await caches.open(PAGES_CACHE);
      expect(await pages.match(ORIGIN + "/checklist")).toBeDefined();
    });

    it.each([
      ["a string", "opened"],
      ["null", null],
      ["another type", { type: "other", url: "/x", stamp: A.raw }],
      ["no url", { type: "opened", stamp: A.raw }],
    ])("a message that is %s gets no waitUntil", (_n, data) => {
      const { scope, listeners } = fakeScope();
      wireWorker(scope, { killed: false, fallbackHtml: FALLBACK });
      expect(dispatchMessage(listeners, data)).toHaveLength(0);
    });
  });

  describe("the respondWith decision and the settled chaining, against a stub handler", () => {
    function stubHandler() {
      const handleFetch = vi.fn<(req: unknown) => Promise<Response | null>>();
      const handleMessage = vi.fn<(msg: unknown) => Promise<void>>();
      const settled = vi.fn(async () => undefined);
      vi.mocked(handlerModule.createHandler).mockReturnValueOnce({
        handleFetch,
        handleMessage,
        settled,
      } as unknown as ReturnType<typeof handlerModule.createHandler>);
      return { handleFetch, handleMessage, settled };
    }

    it("falls back to the network when the handler does not answer", async () => {
      const stub = stubHandler();
      stub.handleFetch.mockResolvedValue(null);
      const { scope, listeners, server, networkCalls } = fakeScope();
      const direct = response("direct", "/checklist");
      server.respond = () => direct;
      wireWorker(scope, { killed: false, fallbackHtml: FALLBACK });
      const { responded } = dispatchFetch(listeners, request("/checklist"));
      expect(await responded).toBe(direct);
      expect(networkCalls).toEqual([ORIGIN + "/checklist"]);
    });

    it("calls settled only after the response, never at dispatch", async () => {
      const stub = stubHandler();
      const pending = deferred<Response | null>();
      stub.handleFetch.mockReturnValue(pending.promise);
      const { scope, listeners } = fakeScope();
      wireWorker(scope, { killed: false, fallbackHtml: FALLBACK });
      const { responded, waits } = dispatchFetch(
        listeners,
        request("/checklist"),
      );
      await flush();
      expect(stub.settled).not.toHaveBeenCalled();

      const res = response("ok", "/checklist");
      pending.resolve(res);
      expect(await responded).toBe(res);
      await waits[0];
      expect(stub.settled).toHaveBeenCalledTimes(1);
    });

    it("calls settled when the response fails, and keeps waitUntil from rejecting", async () => {
      const stub = stubHandler();
      stub.handleFetch.mockRejectedValue(new TypeError("Failed to fetch"));
      const { scope, listeners } = fakeScope();
      wireWorker(scope, { killed: false, fallbackHtml: FALLBACK });
      const { responded, waits } = dispatchFetch(
        listeners,
        request("/checklist"),
      );
      await expect(responded).rejects.toThrow("Failed to fetch");
      await expect(waits[0]).resolves.toBeUndefined();
      expect(stub.settled).toHaveBeenCalledTimes(1);
    });

    it("an ignored request never touches the handler", () => {
      const stub = stubHandler();
      const { scope, listeners } = fakeScope();
      wireWorker(scope, { killed: false, fallbackHtml: FALLBACK });
      dispatchFetch(listeners, request("/api/health", { mode: "cors" }));
      expect(stub.handleFetch).not.toHaveBeenCalled();
      expect(stub.settled).not.toHaveBeenCalled();
    });

    it("calls settled after a message is handled, not before", async () => {
      const stub = stubHandler();
      const pending = deferred<void>();
      stub.handleMessage.mockReturnValue(pending.promise);
      const { scope, listeners } = fakeScope();
      wireWorker(scope, { killed: false, fallbackHtml: FALLBACK });
      const waits = dispatchMessage(listeners, {
        type: "opened",
        url: ORIGIN + "/checklist",
        stamp: A.raw,
      });
      await flush();
      expect(stub.settled).not.toHaveBeenCalled();
      pending.resolve();
      await waits[0];
      expect(stub.settled).toHaveBeenCalledTimes(1);
    });
  });
});

describe("wireWorker, killed", () => {
  const clientOf = (url: string, navigate = vi.fn(async () => undefined)) => ({
    url,
    navigate,
  });

  it("registers install and activate only: no fetch and no message listener", () => {
    const { scope, listeners } = fakeScope();
    wireWorker(scope, { killed: true, fallbackHtml: FALLBACK });
    expect([...listeners.keys()].sort()).toEqual(["activate", "install"]);
  });

  it("install skips waiting", async () => {
    const { scope, listeners, log } = fakeScope();
    wireWorker(scope, { killed: true, fallbackHtml: FALLBACK });
    await Promise.all(dispatchLifecycle(listeners, "install"));
    expect(log).toEqual(["skipWaiting"]);
  });

  it("activate deletes every cache, unregisters, then reloads each window", async () => {
    const one = clientOf(ORIGIN + "/checklist");
    const two = clientOf(ORIGIN + "/");
    const { scope, listeners, caches, log } = fakeScope({
      clients: [one, two],
    });
    await caches.open(PAGES_CACHE);
    await caches.open(STATIC_CACHE);
    await caches.open("something-else");
    one.navigate.mockImplementation(async () => {
      log.push(`navigate ${one.url}`);
    });
    two.navigate.mockImplementation(async () => {
      log.push(`navigate ${two.url}`);
    });
    wireWorker(scope, { killed: true, fallbackHtml: FALLBACK });
    const waits = dispatchLifecycle(listeners, "activate");
    expect(waits).toHaveLength(1);
    await waits[0];

    expect(await caches.keys()).toEqual([]);
    expect(one.navigate).toHaveBeenCalledWith(one.url);
    expect(two.navigate).toHaveBeenCalledWith(two.url);
    expect(log[0]).toBe("unregister");
    expect(log).not.toContain("claim");
  });

  it("swallows errors and still does the remaining steps", async () => {
    const bad = clientOf(
      ORIGIN + "/a",
      vi.fn(async () => {
        throw new Error("navigate failed");
      }),
    );
    const good = clientOf(ORIGIN + "/b");
    const { scope, listeners, caches, log } = fakeScope({
      clients: [bad, good],
    });
    caches.keys = async () => {
      throw new Error("storage error");
    };
    scope.registration.unregister = async () => {
      log.push("unregister");
      throw new Error("unregister failed");
    };
    wireWorker(scope, { killed: true, fallbackHtml: FALLBACK });
    await expect(
      Promise.all(dispatchLifecycle(listeners, "activate")),
    ).resolves.toBeDefined();
    expect(log).toEqual(["unregister"]);
    expect(good.navigate).toHaveBeenCalledWith(good.url);
  });

  it("swallows a failure to list the clients", async () => {
    const { scope, listeners, log } = fakeScope();
    scope.clients.matchAll = async () => {
      throw new Error("no clients");
    };
    wireWorker(scope, { killed: true, fallbackHtml: FALLBACK });
    await expect(
      Promise.all(dispatchLifecycle(listeners, "activate")),
    ).resolves.toBeDefined();
    expect(log).toEqual(["unregister"]);
  });
});
