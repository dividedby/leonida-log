import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";

const source = readFileSync(
  new URL("../public/sw.js", import.meta.url),
  "utf8",
);

type Handler = (event: {
  waitUntil: (promise: Promise<unknown>) => void;
}) => void;

function fakeClient(url: string, navigate = vi.fn(async () => undefined)) {
  return { url, navigate };
}

function loadWorker(options: {
  cacheNames?: string[];
  clients?: ReturnType<typeof fakeClient>[];
}) {
  const handlers = new Map<string, Handler>();
  const caches = new Map<string, true>(
    (options.cacheNames ?? []).map((name) => [name, true]),
  );
  const self = {
    addEventListener: (type: string, handler: Handler) =>
      handlers.set(type, handler),
    skipWaiting: vi.fn(),
    registration: { unregister: vi.fn(async () => true) },
    clients: {
      claim: vi.fn(async () => undefined),
      matchAll: vi.fn(async () => options.clients ?? []),
    },
  };
  const context = {
    self,
    caches: {
      keys: async () => [...caches.keys()],
      delete: async (name: string) => caches.delete(name),
    },
  };
  vm.runInNewContext(source, context);

  async function run(type: string) {
    let waited: Promise<unknown> = Promise.resolve();
    handlers.get(type)?.({ waitUntil: (promise) => (waited = promise) });
    await waited;
  }
  return { self, caches, handlers, run };
}

describe("public/sw.js cleanup stub", () => {
  it("takes over at once on install", async () => {
    const worker = loadWorker({});
    await worker.run("install");
    expect(worker.self.skipWaiting).toHaveBeenCalledOnce();
  });

  it("on activate removes the leonida caches, unregisters and reloads every window", async () => {
    const failing = fakeClient(
      "https://gta.example/stats",
      vi.fn(async () => {
        throw new Error("navigate refused");
      }),
    );
    const home = fakeClient("https://gta.example/");
    const checklist = fakeClient("https://gta.example/checklist?x=1");
    const worker = loadWorker({
      cacheNames: ["leonida-pages-v1", "leonida-static-v1", "other-cache"],
      clients: [home, failing, checklist],
    });

    await worker.run("activate");

    expect([...worker.caches.keys()]).toEqual(["other-cache"]);
    expect(worker.self.registration.unregister).toHaveBeenCalledOnce();
    expect(worker.self.clients.claim).toHaveBeenCalledOnce();
    expect(worker.self.clients.matchAll).toHaveBeenCalledWith({
      type: "window",
      includeUncontrolled: true,
    });
    expect(home.navigate).toHaveBeenCalledWith(home.url);
    expect(failing.navigate).toHaveBeenCalledWith(failing.url);
    expect(checklist.navigate).toHaveBeenCalledWith(checklist.url);
  });

  it("still deletes caches and unregisters when claiming clients fails", async () => {
    const worker = loadWorker({ cacheNames: ["leonida-pages-v1"] });
    worker.self.clients.claim.mockRejectedValue(new Error("claim refused"));

    await worker.run("activate");

    expect([...worker.caches.keys()]).toEqual([]);
    expect(worker.self.registration.unregister).toHaveBeenCalledOnce();
  });

  it("is safe to run twice", async () => {
    const worker = loadWorker({ cacheNames: ["leonida-pages-v1"] });
    await worker.run("activate");
    await worker.run("activate");
    expect([...worker.caches.keys()]).toEqual([]);
  });

  it("never intercepts a request", () => {
    const worker = loadWorker({});
    expect(worker.handlers.has("fetch")).toBe(false);
    expect(worker.handlers.has("message")).toBe(false);
    expect(worker.handlers.has("push")).toBe(false);
  });
});
