import { describe, expect, it, vi } from "vitest";
import { FakeCaches } from "./fake-cache";
import {
  deferred,
  doc,
  fakeClock,
  flush,
  ORIGIN,
  request,
  response,
  stampOf,
} from "./fixtures";
import { createHandler } from "./handler";
import type { Stamp } from "./stamp";
import {
  PAGES_CACHE,
  STAMP_HEADER,
  STATE_PATH,
  STATIC_CACHE,
  type RequestLike,
} from "./sw-types";

const A = stampOf(1);
const B = stampOf(2);
const OTHER_BUILD = stampOf(3, "rev000000002");
const FALLBACK = "<!doctype html><title>offline</title>not saved";

type Responder = (req: RequestLike) => Response | Promise<Response>;

function setup(
  options: {
    D?: Stamp | null;
    lastRev?: string | null;
    pages?: Record<string, { stamp: Stamp; html: string }>;
    caches?: FakeCaches;
  } = {},
) {
  const caches = options.caches ?? new FakeCaches();
  const clock = fakeClock();
  const sent: RequestLike[] = [];
  const server: { respond: Responder } = {
    respond: () => {
      throw new TypeError("Failed to fetch");
    },
  };
  const handler = createHandler({
    fetch: async (req) => {
      sent.push(req);
      return server.respond(req);
    },
    caches,
    clock,
    origin: ORIGIN,
    fallbackHtml: FALLBACK,
  });
  return {
    caches,
    clock,
    sent,
    server,
    handler,
    preload: async () => {
      const pages = await caches.open(PAGES_CACHE);
      await pages.put(
        ORIGIN + STATE_PATH,
        new Response(
          JSON.stringify({
            D: options.D?.raw ?? null,
            lastRev: options.lastRev ?? null,
          }),
        ),
      );
      for (const [path, { stamp, html }] of Object.entries(
        options.pages ?? {},
      )) {
        await pages.put(
          ORIGIN + path,
          new Response(html, {
            headers: {
              "content-type": "text/html; charset=utf-8",
              [STAMP_HEADER]: stamp.raw,
            },
          }),
        );
      }
    },
  };
}

/** setup() with the pages cache already holding D and saved pages. */
async function preloaded(options: Parameters<typeof setup>[0]) {
  const world = setup(options);
  await world.preload();
  return world;
}

function pageKeys(caches: FakeCaches): string[] {
  const pages = caches.stores.get(PAGES_CACHE);
  return [...(pages?.entries.keys() ?? [])]
    .filter((key) => !key.endsWith(STATE_PATH))
    .map((key) => key.slice(ORIGIN.length))
    .sort();
}

function savedState(caches: FakeCaches) {
  const raw = caches.stores
    .get(PAGES_CACHE)
    ?.entries.get(ORIGIN + STATE_PATH)?.body;
  return raw
    ? (JSON.parse(raw) as { D: string | null; lastRev: string | null })
    : null;
}

function staticKeys(caches: FakeCaches): string[] {
  return [...(caches.stores.get(STATIC_CACHE)?.entries.keys() ?? [])]
    .map((key) => key.slice(ORIGIN.length))
    .sort();
}

describe("a navigation online", () => {
  it("returns the response untouched and saves its document with its stamp", async () => {
    const { handler, server, caches } = setup();
    const html = doc(A);
    const res = response(html, "/map");
    server.respond = () => res;

    const out = await handler.handleFetch(request("/map"));

    expect(out).toBe(res);
    expect(await out!.text()).toBe(html);
    await handler.settled();
    expect(pageKeys(caches)).toEqual(["/map"]);
    const entry = caches.stores.get(PAGES_CACHE)!.entries.get(`${ORIGIN}/map`)!;
    expect(entry.body).toBe(html);
    expect(new Headers(entry.headers).get(STAMP_HEADER)).toBe(A.raw);
    expect(savedState(caches)).toEqual({ D: A.raw, lastRev: A.rev });
  });

  it("hands the response back once headers arrive, however long the body takes", async () => {
    const { handler, server, caches } = setup();
    let finish!: () => void;
    const encoder = new TextEncoder();
    const html = doc(A);
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(html.slice(0, 40)));
        finish = () => {
          controller.enqueue(encoder.encode(html.slice(40)));
          controller.close();
        };
      },
    });
    const res = response(body, "/map");
    server.respond = () => res;

    // Resolves while the body is still open: nothing waits for it.
    expect(await handler.handleFetch(request("/map"))).toBe(res);
    expect(pageKeys(caches)).toEqual([]);

    finish();
    expect(await res.text()).toBe(html);
    await handler.settled();
    expect(pageKeys(caches)).toEqual(["/map"]);
    expect(savedState(caches)?.D).toBe(A.raw);
  });

  it("saves in the background: the save is there after settled()", async () => {
    const { handler, server, caches } = setup();
    server.respond = () => response(doc(A), "/map");
    await handler.handleFetch(request("/map"));
    await handler.settled();
    expect(pageKeys(caches)).toEqual(["/map"]);
  });

  it("still orders the save by the request's send tick", async () => {
    // A document sent before an action's response, delivered after it, is
    // refused by rule 3 even though its response was handed back at once.
    const { handler, server, caches } = await preloaded({
      D: A,
      lastRev: A.rev,
    });
    const early = deferred<Response>();
    server.respond = (req) =>
      req.method === "POST"
        ? response("", "/", { headers: { "x-action-redirect": "/;push" } })
        : early.promise;
    const earlyNav = handler.handleFetch(request("/early"));
    await flush();
    await handler.handleFetch(
      request("/", {
        method: "POST",
        mode: "cors",
        headers: { "next-action": "x" },
      }),
    );
    early.resolve(response(doc(B), "/early"));
    await earlyNav;
    await handler.settled();
    expect(pageKeys(caches)).toEqual([]);
    expect(savedState(caches)?.D).toBeNull();
  });

  it("saves under the key without the hash", async () => {
    const { handler, server, caches } = setup();
    server.respond = () => response(doc(A), "/onboarding");
    await handler.handleFetch(request("/onboarding?chapter=2#y"));
    await handler.settled();
    expect(pageKeys(caches)).toEqual(["/onboarding?chapter=2"]);
  });

  it("wipes saved pages when the stamp changes and keeps only the new one", async () => {
    const { handler, server, caches } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: { "/more": { stamp: A, html: doc(A) } },
    });
    server.respond = () => response(doc(B), "/map");
    await handler.handleFetch(request("/map"));
    await handler.settled();
    expect(pageKeys(caches)).toEqual(["/map"]);
    expect(savedState(caches)?.D).toBe(B.raw);
  });

  it("keeps saved pages when the stamp is the device stamp", async () => {
    const { handler, server, caches } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: { "/more": { stamp: A, html: doc(A) } },
    });
    server.respond = () => response(doc(A), "/map");
    await handler.handleFetch(request("/map"));
    await handler.settled();
    expect(pageKeys(caches)).toEqual(["/map", "/more"]);
  });

  it("deletes the static cache when the build revision changes", async () => {
    const { handler, server, caches } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: { "/more": { stamp: A, html: doc(A) } },
    });
    const statics = await caches.open(STATIC_CACHE);
    await statics.put(`${ORIGIN}/_next/static/old.js`, new Response("x"));
    server.respond = () => response(doc(OTHER_BUILD), "/map");
    await handler.handleFetch(request("/map"));
    await handler.settled();
    expect(staticKeys(caches)).toEqual([]);
    expect(pageKeys(caches)).toEqual(["/map"]);
    expect(savedState(caches)?.lastRev).toBe(OTHER_BUILD.rev);
  });

  it("keeps lastRev when a wipe nulls D, so a later revision change is seen", async () => {
    const { handler, server, caches } = await preloaded({
      D: A,
      lastRev: A.rev,
    });
    const statics = await caches.open(STATIC_CACHE);
    await statics.put(`${ORIGIN}/_next/static/old.js`, new Response("x"));
    server.respond = () => response("<html><body>edge</body></html>", "/map");
    await handler.handleFetch(request("/map"));
    await handler.settled();
    expect(savedState(caches)).toEqual({ D: null, lastRev: A.rev });
    server.respond = () => response(doc(OTHER_BUILD), "/map");
    await handler.handleFetch(request("/map"));
    await handler.settled();
    expect(staticKeys(caches)).toEqual([]);
  });

  it.each([
    [
      "an opaqueredirect",
      () =>
        response(null, "/map", { status: 0, type: "opaqueredirect", url: "" }),
    ],
    ["a 500", () => response("boom", "/map", { status: 500 })],
    ["a 503", () => response("down", "/map", { status: 503 })],
    ["a 404", () => response(doc(B), "/map", { status: 404 })],
    [
      "a cross-origin response",
      () => response(doc(B), "/map", { url: "https://other.example/map" }),
    ],
  ])("passes %s through and touches no cache", async (_name, make) => {
    const { handler, server, caches } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: { "/more": { stamp: A, html: doc(A) } },
    });
    const res = make();
    server.respond = () => res;
    expect(await handler.handleFetch(request("/map"))).toBe(res);
    await handler.settled();
    expect(pageKeys(caches)).toEqual(["/more"]);
    expect(savedState(caches)).toEqual({ D: A.raw, lastRev: A.rev });
    expect(caches.stores.has(STATIC_CACHE)).toBe(false);
  });

  it("observes a redirected stamped document but never saves it", async () => {
    const { handler, server, caches } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: { "/more": { stamp: A, html: doc(A) } },
    });
    const res = response(doc(B), "/map", { redirected: true });
    server.respond = () => res;
    expect(await handler.handleFetch(request("/map"))).toBe(res);
    await handler.settled();
    expect(pageKeys(caches)).toEqual([]);
    expect(savedState(caches)?.D).toBe(B.raw);
  });

  it("does not save the Access login page, and wipes (rule 5)", async () => {
    const { handler, server, caches } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: { "/more": { stamp: A, html: doc(A) } },
    });
    const login = response(
      "<!DOCTYPE html><html><body>Sign in</body></html>",
      "/map",
    );
    server.respond = () => login;
    expect(await handler.handleFetch(request("/map"))).toBe(login);
    await handler.settled();
    expect(pageKeys(caches)).toEqual([]);
    expect(savedState(caches)?.D).toBeNull();
  });

  it("waits for a slow response however long and never swaps in the saved copy", async () => {
    const { handler, server, clock } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: { "/map": { stamp: A, html: doc(A, "<main>old</main>") } },
    });
    const slow = deferred<Response>();
    server.respond = () => slow.promise;
    let done = false;
    const pending = handler.handleFetch(request("/map")).then((res) => {
      done = true;
      return res;
    });
    await clock.advance(10 * 60 * 1000);
    expect(done).toBe(false);
    slow.resolve(response(doc(A, "<main>fresh</main>"), "/map"));
    expect(await (await pending)!.text()).toContain("fresh");
  });

  it("never swaps in the saved copy for a response whose body is slow", async () => {
    const { handler, server } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: { "/map": { stamp: A, html: doc(A, "<main>old</main>") } },
    });
    const res = response(
      new ReadableStream<Uint8Array>({ start() {} }),
      "/map",
    );
    server.respond = () => res;
    expect(await handler.handleFetch(request("/map"))).toBe(res);
  });
});

describe("a navigation offline", () => {
  const savedA = { "/map": { stamp: A, html: doc(A, "<main>saved</main>") } };

  it("serves the matching entry with data-offline on the html tag", async () => {
    const { handler } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: savedA,
    });
    const res = (await handler.handleFetch(request("/map")))!;
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    const body = await res.text();
    expect(body).toContain('<html data-offline lang="en"');
    expect(body).toContain("<main>saved</main>");
    expect(body.match(/data-offline/g)).toHaveLength(1);
  });

  it("serves a page it saved earlier in this session", async () => {
    const { handler, server } = setup();
    server.respond = () => response(doc(A, "<main>saved</main>"), "/map");
    await handler.handleFetch(request("/map"));
    await handler.settled();
    server.respond = () => {
      throw new TypeError("offline");
    };
    const res = (await handler.handleFetch(request("/map")))!;
    expect(await res.text()).toContain("<main>saved</main>");
  });

  it("serves it after a restart, since D is loaded from the pages cache", async () => {
    const first = setup();
    first.server.respond = () => response(doc(A), "/map");
    await first.handler.handleFetch(request("/map"));
    await first.handler.settled();
    const second = setup({ caches: first.caches });
    const res = (await second.handler.handleFetch(request("/map")))!;
    expect(res.status).toBe(200);
  });

  it("answers the fallback, 503, when an entry's stamp is not D, and deletes the entry", async () => {
    const { handler, caches } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: { "/map": { stamp: B, html: doc(B) } },
    });
    const res = (await handler.handleFetch(request("/map")))!;
    expect(res.status).toBe(503);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(await res.text()).toBe(FALLBACK);
    expect(pageKeys(caches)).toEqual([]);
  });

  it("answers the fallback when D is null, even with an entry", async () => {
    const { handler, caches } = await preloaded({
      D: null,
      pages: { "/map": { stamp: A, html: doc(A) } },
    });
    const res = (await handler.handleFetch(request("/map")))!;
    expect(res.status).toBe(503);
    expect(pageKeys(caches)).toEqual([]);
  });

  it("answers the fallback when nothing is saved", async () => {
    const { handler } = setup();
    const res = (await handler.handleFetch(request("/map")))!;
    expect(res.status).toBe(503);
    expect(await res.text()).toBe(FALLBACK);
  });

  it("does not serve another page's entry", async () => {
    const { handler } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: savedA,
    });
    const res = (await handler.handleFetch(request("/more")))!;
    expect(res.status).toBe(503);
  });

  it("answers an offline form POST navigation with a 303 to the same URL", async () => {
    const { handler, caches } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: savedA,
    });
    const res = (await handler.handleFetch(
      request("/done?x=1", { method: "POST" }),
    ))!;
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(`${ORIGIN}/done?x=1`);
    expect(pageKeys(caches)).toEqual(["/map"]);
  });
});

describe("a form POST navigation online", () => {
  it("goes to the network, returns its response untouched and saves nothing", async () => {
    const { handler, server, caches, sent } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: { "/map": { stamp: A, html: doc(A) } },
    });
    const res = response(doc(B), "/done", { status: 200 });
    server.respond = () => res;
    const req = request("/done", { method: "POST" });
    expect(await handler.handleFetch(req)).toBe(res);
    expect(sent).toEqual([req]);
    expect(pageKeys(caches)).toEqual(["/map"]);
    expect(savedState(caches)?.D).toBe(A.raw);
  });
});

describe("server actions", () => {
  const action = () =>
    request("/", {
      method: "POST",
      mode: "cors",
      headers: { "next-action": "abc" },
    });

  it("with x-action-redirect wipes and nulls D, returning the response untouched without reading it", async () => {
    const { handler, server, caches } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: { "/map": { stamp: A, html: doc(A) } },
    });
    const res = response("", "/", {
      contentType: "text/x-component",
      headers: { "x-action-redirect": "/done;push" },
    });
    const text = vi.spyOn(res, "text");
    const clone = vi.spyOn(res, "clone");
    const body = vi.spyOn(res, "body", "get");
    server.respond = () => res;

    expect(await handler.handleFetch(action())).toBe(res);

    expect(text).not.toHaveBeenCalled();
    expect(clone).not.toHaveBeenCalled();
    expect(body).not.toHaveBeenCalled();
    expect(pageKeys(caches)).toEqual([]);
    expect(savedState(caches)).toEqual({ D: null, lastRev: A.rev });
  });

  it("wipes before the response is handed back", async () => {
    const { handler, server, caches } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: { "/map": { stamp: A, html: doc(A) } },
    });
    server.respond = () =>
      response("", "/", { headers: { "x-action-redirect": "/;push" } });
    await handler.handleFetch(action());
    expect(pageKeys(caches)).toEqual([]);
  });

  it("without the header changes nothing and saves nothing", async () => {
    const { handler, server, caches } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: { "/map": { stamp: A, html: doc(A) } },
    });
    const res = response("", "/", { contentType: "text/x-component" });
    server.respond = () => res;
    expect(await handler.handleFetch(action())).toBe(res);
    expect(pageKeys(caches)).toEqual(["/map"]);
    expect(savedState(caches)).toEqual({ D: A.raw, lastRev: A.rev });
  });

  it("rejects with the fetch error when the network fails, touching nothing", async () => {
    const { handler, caches } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: { "/map": { stamp: A, html: doc(A) } },
    });
    await expect(handler.handleFetch(action())).rejects.toThrow(
      "Failed to fetch",
    );
    expect(pageKeys(caches)).toEqual(["/map"]);
    expect(savedState(caches)).toEqual({ D: A.raw, lastRev: A.rev });
  });

  it("makes a document sent before the response lose and stay unsaved", async () => {
    const { handler, server, caches } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: { "/map": { stamp: A, html: doc(A) } },
    });
    const early = deferred<Response>();
    const sentOrder: string[] = [];
    server.respond = (req) => {
      sentOrder.push(req.url);
      if (req.url.endsWith("/early")) return early.promise;
      return response("", "/", { headers: { "x-action-redirect": "/;push" } });
    };
    const earlyNav = handler.handleFetch(request("/early"));
    await flush();
    await handler.handleFetch(action());
    early.resolve(response(doc(B), "/early"));
    await earlyNav;
    expect(pageKeys(caches)).toEqual([]);
    expect(savedState(caches)?.D).toBeNull();
  });
});

describe("requests the worker does not own", () => {
  it.each([
    ["an RSC fetch", request("/map", { mode: "cors", headers: { rsc: "1" } })],
    ["a health probe", request("/api/health", { mode: "cors" })],
    ["the Access path", request("/cdn-cgi/access/authorized")],
    ["a cross-origin request", request("/", { origin: "https://x.example" })],
    ["a PUT", request("/map", { method: "PUT" })],
  ])("gets no respondWith for %s", async (_name, req) => {
    const { handler, sent } = setup();
    expect(await handler.handleFetch(req)).toBeNull();
    expect(sent).toEqual([]);
  });
});

describe("static files", () => {
  const script = () =>
    request("/_next/static/chunks/a.js", { mode: "no-cors" });

  it("fetches on a miss, stores a 200 and answers from the cache after", async () => {
    const { handler, server, caches, sent } = setup();
    server.respond = () =>
      response("js", "/_next/static/chunks/a.js", {
        contentType: "text/javascript",
      });
    expect(await (await handler.handleFetch(script()))!.text()).toBe("js");
    expect(staticKeys(caches)).toEqual(["/_next/static/chunks/a.js"]);

    server.respond = () => {
      throw new TypeError("offline");
    };
    expect(await (await handler.handleFetch(script()))!.text()).toBe("js");
    expect(sent).toHaveLength(1);
  });

  it.each([404, 500, 503])("never stores a %s", async (status) => {
    const { handler, server, caches } = setup();
    const res = response("nope", "/_next/static/chunks/a.js", { status });
    server.respond = () => res;
    expect(await handler.handleFetch(script())).toBe(res);
    expect(staticKeys(caches)).toEqual([]);
  });

  it("fails like the network when a file is neither cached nor reachable", async () => {
    const { handler } = setup();
    await expect(handler.handleFetch(script())).rejects.toThrow();
  });

  it("asks the network first for the icon and falls back to the copy", async () => {
    const { handler, server, caches } = setup();
    server.respond = () =>
      response("<svg>1</svg>", "/icon.svg", { contentType: "image/svg+xml" });
    const req = () => request("/icon.svg", { mode: "no-cors" });
    expect(await (await handler.handleFetch(req()))!.text()).toBe(
      "<svg>1</svg>",
    );
    server.respond = () =>
      response("<svg>2</svg>", "/icon.svg", { contentType: "image/svg+xml" });
    expect(await (await handler.handleFetch(req()))!.text()).toBe(
      "<svg>2</svg>",
    );
    server.respond = () => {
      throw new TypeError("offline");
    };
    expect(await (await handler.handleFetch(req()))!.text()).toBe(
      "<svg>2</svg>",
    );
    expect(staticKeys(caches)).toEqual(["/icon.svg"]);
  });
});

describe("saving a document also saves the files it names", () => {
  const html = doc(
    A,
    `<link rel="stylesheet" href="/_next/static/css/c.css"><script src="/_next/static/chunks/a.js"></script>` +
      `<link rel="preload" href="/_next/static/media/work-sans.woff2" as="font">` +
      `<script>self.__next_f.push([1,"1:I[\\"static/chunks/b.js\\"]"])</script>` +
      `<script src="https://cdn.example/_next/static/chunks/evil.js"></script>`,
  );

  it("fetches the missing ones into the static cache", async () => {
    const { handler, server, caches, sent } = setup();
    server.respond = (req) => {
      const path = new URL(req.url).pathname;
      return path === "/map"
        ? response(html, "/map")
        : response(`file ${path}`, path, {
            contentType: "application/octet-stream",
          });
    };
    await handler.handleFetch(request("/map"));
    await handler.settled();
    expect(staticKeys(caches)).toEqual([
      "/_next/static/chunks/a.js",
      "/_next/static/chunks/b.js",
      "/_next/static/css/c.css",
      "/_next/static/media/work-sans.woff2",
    ]);
    expect(sent.map((r) => new URL(r.url).origin)).toEqual(
      Array(5).fill(ORIGIN),
    );
  });

  it("skips files already cached and never stores a non-200", async () => {
    const { handler, server, caches, sent } = setup();
    const statics = await caches.open(STATIC_CACHE);
    await statics.put(
      `${ORIGIN}/_next/static/chunks/a.js`,
      new Response("kept"),
    );
    server.respond = (req) => {
      const path = new URL(req.url).pathname;
      if (path === "/map") return response(html, "/map");
      if (path.endsWith("c.css"))
        return response("gone", path, { status: 404 });
      return response("ok", path, { contentType: "application/octet-stream" });
    };
    await handler.handleFetch(request("/map"));
    await handler.settled();
    expect(staticKeys(caches)).toEqual([
      "/_next/static/chunks/a.js",
      "/_next/static/chunks/b.js",
      "/_next/static/media/work-sans.woff2",
    ]);
    expect(
      sent.some((r) => new URL(r.url).pathname === "/_next/static/chunks/a.js"),
    ).toBe(false);
  });

  it("does nothing when the document is not saved", async () => {
    const { handler, server, sent } = setup();
    server.respond = () => response(html, "/map", { status: 500 });
    await handler.handleFetch(request("/map"));
    await handler.settled();
    expect(sent).toHaveLength(1);
  });
});

describe("opened messages", () => {
  const opened = (url: string, stamp: Stamp) => ({
    type: "opened",
    url,
    stamp: stamp.raw,
  });

  it("wipes at once when the stamp differs from D, before any fetch", async () => {
    const { handler, caches, sent } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: { "/more": { stamp: A, html: doc(A) } },
    });
    void handler.handleMessage(opened("/map", B));
    await handler.settled();
    expect(pageKeys(caches)).toEqual([]);
    expect(savedState(caches)?.D).toBeNull();
    expect(sent).toEqual([]);
  });

  it("then fetches the document itself after 250 ms and saves it, settling D", async () => {
    const { handler, server, caches, sent, clock } = await preloaded({
      D: A,
      lastRev: A.rev,
    });
    server.respond = () => response(doc(B), "/map");
    const done = handler.handleMessage(opened("/map", B));
    await clock.advance(249);
    expect(sent).toEqual([]);
    await clock.advance(1);
    await done;

    expect(sent).toHaveLength(1);
    const req = sent[0] as unknown as Request;
    expect(req.url).toBe(`${ORIGIN}/map`);
    expect(req.method).toBe("GET");
    expect(req.redirect).toBe("manual");
    expect(req.credentials).toBe("same-origin");
    expect(req.headers.get("accept")).toBe("text/html");
    expect(pageKeys(caches)).toEqual(["/map"]);
    expect(savedState(caches)?.D).toBe(B.raw);
  });

  it("keeps the query string and uses the cache key", async () => {
    const { handler, server, caches, clock } = await preloaded({
      D: A,
      lastRev: A.rev,
    });
    server.respond = () => response(doc(A), "/onboarding");
    const done = handler.handleMessage(opened("/onboarding?chapter=3", A));
    await clock.advance(250);
    await done;
    expect(pageKeys(caches)).toEqual(["/onboarding?chapter=3"]);
  });

  it("collapses messages for one URL inside the debounce into one fetch", async () => {
    const { handler, server, clock, sent } = await preloaded({
      D: A,
      lastRev: A.rev,
    });
    server.respond = () => response(doc(A), "/map");
    const all = [
      handler.handleMessage(opened("/map", A)),
      handler.handleMessage(opened("/map", A)),
    ];
    await clock.advance(100);
    all.push(handler.handleMessage(opened("/map", A)));
    await clock.advance(250);
    await Promise.all(all);
    expect(sent).toHaveLength(1);
  });

  it("debounces each URL on its own", async () => {
    const { handler, server, clock, sent } = await preloaded({
      D: A,
      lastRev: A.rev,
    });
    server.respond = (req) => response(doc(A), new URL(req.url).pathname);
    const all = [
      handler.handleMessage(opened("/map", A)),
      handler.handleMessage(opened("/more", A)),
    ];
    await clock.advance(250);
    await Promise.all(all);
    expect(sent.map((r) => new URL(r.url).pathname).sort()).toEqual([
      "/map",
      "/more",
    ]);
  });

  it("allows one fetch in flight per URL and one more after it for messages that arrive meanwhile", async () => {
    const { handler, server, clock, sent } = await preloaded({
      D: A,
      lastRev: A.rev,
    });
    const first = deferred<Response>();
    let calls = 0;
    server.respond = () =>
      ++calls === 1 ? first.promise : response(doc(B), "/map");
    const all = [handler.handleMessage(opened("/map", A))];
    await clock.advance(250);
    expect(sent).toHaveLength(1);

    all.push(handler.handleMessage(opened("/map", B)));
    all.push(handler.handleMessage(opened("/map", B)));
    await flush();
    expect(sent).toHaveLength(1);

    first.resolve(response(doc(A), "/map"));
    await flush();
    await clock.advance(250);
    await Promise.all(all);
    expect(sent).toHaveLength(2);
  });

  it("skips the fetch when the URL was saved in the last 5 s with the same stamp", async () => {
    const { handler, server, clock, sent } = setup();
    server.respond = () => response(doc(A), "/map");
    await handler.handleFetch(request("/map"));
    await clock.advance(1000);

    const done = handler.handleMessage(opened("/map", A));
    await clock.advance(250);
    await done;
    expect(sent).toHaveLength(1);

    await clock.advance(5000);
    const later = handler.handleMessage(opened("/map", A));
    await clock.advance(250);
    await later;
    expect(sent).toHaveLength(2);
  });

  it("does not skip when the stamp differs from the one saved", async () => {
    const { handler, server, clock, sent } = setup();
    server.respond = () => response(doc(A), "/map");
    await handler.handleFetch(request("/map"));
    server.respond = () => response(doc(B), "/map");
    const done = handler.handleMessage(opened("/map", B));
    await clock.advance(250);
    await done;
    expect(sent).toHaveLength(2);
  });

  it("does not skip when a wipe has removed the saved copy", async () => {
    const { handler, server, clock, sent } = setup();
    server.respond = () => response(doc(A), "/map");
    await handler.handleFetch(request("/map"));
    server.respond = () =>
      response("", "/", { headers: { "x-action-redirect": "/;push" } });
    await handler.handleFetch(
      request("/", {
        method: "POST",
        mode: "cors",
        headers: { "next-action": "x" },
      }),
    );
    server.respond = () => response(doc(A), "/map");
    const done = handler.handleMessage(opened("/map", A));
    await clock.advance(250);
    await done;
    expect(sent).toHaveLength(3);
  });

  it("saves nothing and wipes nothing when its fetch is an opaqueredirect", async () => {
    const { handler, server, caches, clock } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: { "/more": { stamp: A, html: doc(A) } },
    });
    server.respond = () =>
      response(null, "/map", { status: 0, type: "opaqueredirect", url: "" });
    const done = handler.handleMessage(opened("/map", A));
    await clock.advance(250);
    await done;
    expect(pageKeys(caches)).toEqual(["/more"]);
    expect(savedState(caches)?.D).toBe(A.raw);
  });

  it("survives a failing fetch", async () => {
    const { handler, clock } = await preloaded({ D: A, lastRev: A.rev });
    const done = handler.handleMessage(opened("/map", A));
    await clock.advance(250);
    await expect(done).resolves.toBeUndefined();
  });

  it.each([
    ["no type", { url: "/map", stamp: A.raw }],
    ["another type", { type: "other", url: "/map", stamp: A.raw }],
    ["a missing URL", { type: "opened", stamp: A.raw }],
    [
      "a cross-origin URL",
      { type: "opened", url: "https://x.example/map", stamp: A.raw },
    ],
    ["a malformed stamp", { type: "opened", url: "/map", stamp: "nope" }],
    [
      "a stamp with markup",
      { type: "opened", url: "/map", stamp: `${A.raw}" x="` },
    ],
    ["null", null],
    ["a string", "opened"],
  ])("ignores a message with %s", async (_name, msg) => {
    const { handler, caches, sent, clock } = await preloaded({
      D: A,
      lastRev: A.rev,
      pages: { "/more": { stamp: A, html: doc(A) } },
    });
    const done = handler.handleMessage(msg);
    await clock.advance(250);
    await done;
    expect(sent).toEqual([]);
    expect(pageKeys(caches)).toEqual(["/more"]);
  });
});
