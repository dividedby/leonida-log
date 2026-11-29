// The worker's fetch and message logic with the network, the Cache API and the
// clock injected (ADR 0013). No Node imports: this runs in the worker.
import { observe } from "./observe";
import { cacheKey, classify, isSavable } from "./rules";
import { parseStamp, type Stamp } from "./stamp";
import {
  ACTION_REDIRECT_HEADER,
  PAGES_CACHE,
  STAMP_HEADER,
  STATE_PATH,
  STATIC_CACHE,
  type CachesLike,
  type DeviceState,
  type Effect,
  type Observation,
  type RequestLike,
} from "./sw-types";

export interface Clock {
  now(): number;
  wait(ms: number): Promise<void>;
}

export interface HandlerOptions {
  fetch: (req: RequestLike) => Promise<Response>;
  caches: CachesLike;
  clock: Clock;
  origin: string;
  fallbackHtml: string;
}

export interface Handler {
  /** `null` means the worker does not answer: no `respondWith`. */
  handleFetch(req: RequestLike): Promise<Response | null>;
  handleMessage(msg: unknown): Promise<void>;
  /**
   * Resolves when every queued state change and background save is done,
   * including a navigation's read, observation and save, which run after its
   * response has been handed back. The worker passes it to `waitUntil`.
   */
  settled(): Promise<void>;
}

const DEBOUNCE_MS = 250;
const RESAVE_WINDOW_MS = 5000;
const ASSET_CONCURRENCY = 4;
const HTML = "text/html; charset=utf-8";

// An absolute `/_next/static/...` path, or the bare `static/...` form in the
// inline flight data. Not preceded by a host or path character, so another
// origin's copy of the path is not taken.
const ASSET_PATH = /(?<![\w.:/-])\/_next\/static\/[^"'\s\\)<>]+/g;
const FLIGHT_ASSET =
  /(?<![\w.:/-])static\/(?:chunks|css|media)\/[^"'\s\\)<>]+/g;

export function extractAssets(html: string): string[] {
  const found = new Set<string>();
  for (const match of html.matchAll(ASSET_PATH)) found.add(match[0]);
  for (const match of html.matchAll(FLIGHT_ASSET)) {
    found.add(`/_next/${match[0]}`);
  }
  return [...found];
}

interface DebounceEntry {
  phase: "waiting" | "fetching";
  stamp: Stamp;
  /** A message arrived while the fetch was in flight: fetch once more after. */
  dirty: boolean;
  done: Promise<void>;
}

export function createHandler(options: HandlerOptions): Handler {
  const { caches, clock, origin, fallbackHtml } = options;
  const stateKey = origin + STATE_PATH;

  let state: DeviceState = { D: null, lastRev: null, tick: 0, L: 0 };

  // One queue for every state change, in the order requests asked for them.
  // The first task loads the persisted state, so counters start at zero and D
  // is whatever the pages cache held when the worker first needed it.
  let tail: Promise<unknown> = Promise.resolve();
  let loaded = false;
  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = tail.then(async () => {
      if (!loaded) {
        loaded = true;
        await loadState();
      }
      return task();
    });
    tail = run.catch(() => undefined);
    return run;
  }

  const background = new Set<Promise<void>>();
  function inBackground(work: Promise<void>) {
    const tracked = work
      .catch(() => undefined)
      .finally(() => background.delete(tracked));
    background.add(tracked);
  }

  /** Counts a request as it is sent; the value is its `sentTick`. */
  function bump(): number {
    state = { ...state, tick: state.tick + 1 };
    return state.tick;
  }

  // URL key -> when and with which stamp this worker last saved it.
  const lastSaved = new Map<string, { stamp: string; at: number }>();

  async function loadState() {
    try {
      const pages = await caches.open(PAGES_CACHE);
      const stored = await pages.match(stateKey);
      if (!stored) return;
      const parsed: unknown = await stored.json();
      if (typeof parsed !== "object" || parsed === null) return;
      const { D, lastRev } = parsed as { D?: unknown; lastRev?: unknown };
      state = {
        ...state,
        D: typeof D === "string" ? stampFromRaw(D) : null,
        lastRev: typeof lastRev === "string" ? lastRev : null,
      };
    } catch {
      // Unreadable state is D = null: nothing is served until a stamp is seen.
    }
  }

  async function persist() {
    const pages = await caches.open(PAGES_CACHE);
    await pages.put(
      stateKey,
      new Response(
        JSON.stringify({ D: state.D?.raw ?? null, lastRev: state.lastRev }),
        { headers: { "content-type": "application/json" } },
      ),
    );
  }

  async function wipePages() {
    lastSaved.clear();
    const pages = await caches.open(PAGES_CACHE);
    for (const key of await pages.keys()) {
      if (new URL(key.url).pathname !== STATE_PATH) await pages.delete(key.url);
    }
  }

  /**
   * Applies one observation through the queue. `onSave` runs only when the
   * reducer allows the observed response to be saved. The new state is
   * persisted before anything is deleted, so a worker killed halfway leaves
   * a D that no leftover entry matches.
   */
  function apply(
    obs: Observation,
    onSave?: () => Promise<void>,
  ): Promise<Effect> {
    return enqueue(async () => {
      const before = state;
      const result = observe(state, obs);
      state = result.state;
      const { effect } = result;
      try {
        if (
          before.D?.raw !== state.D?.raw ||
          before.lastRev !== state.lastRev
        ) {
          await persist();
        }
      } finally {
        if (effect.wipeStatic) await caches.delete(STATIC_CACHE);
        if (effect.wipePages) await wipePages();
      }
      if (effect.save && onSave) await onSave();
      return effect;
    });
  }

  function fallback(): Response {
    return new Response(fallbackHtml, {
      status: 503,
      headers: { "content-type": HTML },
    });
  }

  // Offline: serve the saved copy only if it is labelled with D.
  function serveSaved(req: RequestLike): Promise<Response> {
    return enqueue(async () => {
      const pages = await caches.open(PAGES_CACHE);
      const key = cacheKey(req.url);
      const entry = await pages.match(key);
      if (!entry) return fallback();
      const html = await entry.text();
      const { D } = state;
      if (
        D !== null &&
        entry.headers.get(STAMP_HEADER) === D.raw &&
        parseStamp(html)?.raw === D.raw
      ) {
        return new Response(
          html.replace(/<html(?=[\s/>])/i, "<html data-offline"),
          {
            status: 200,
            headers: {
              "content-type": entry.headers.get("content-type") ?? HTML,
            },
          },
        );
      }
      await pages.delete(key);
      return fallback();
    });
  }

  async function savePage(url: string, html: string, stamp: Stamp) {
    const pages = await caches.open(PAGES_CACHE);
    const key = cacheKey(url);
    await pages.put(
      key,
      new Response(html, {
        status: 200,
        headers: { "content-type": HTML, [STAMP_HEADER]: stamp.raw },
      }),
    );
    lastSaved.set(key, { stamp: stamp.raw, at: clock.now() });
    inBackground(fetchAssets(html));
  }

  async function fetchAssets(html: string) {
    const statics = await caches.open(STATIC_CACHE);
    const wanted: string[] = [];
    for (const path of extractAssets(html)) {
      const key = cacheKey(origin + path);
      if (!(await statics.match(key))) wanted.push(key);
    }
    for (let i = 0; i < wanted.length; i += ASSET_CONCURRENCY) {
      await Promise.all(
        wanted.slice(i, i + ASSET_CONCURRENCY).map(async (key) => {
          try {
            bump();
            const res = await options.fetch(
              new Request(key, { credentials: "same-origin" }),
            );
            if (res.status === 200) await statics.put(key, res);
          } catch {
            // A file that cannot be fetched now is fetched when it is used.
          }
        }),
      );
    }
  }

  /**
   * Starts observing a document response: reads a clone, checks it, applies
   * the observation and saves when allowed. Returns null when the response is
   * not a same-origin 200 HTML document, which is no observation at all. The
   * caller hands the original response to the browser at once and keeps this
   * work in the background; the clone is taken before anyone reads the body.
   */
  function observeDocument(
    req: RequestLike,
    res: Response,
    sentTick: number,
  ): Promise<void> | null {
    const type = (res.headers.get("content-type") ?? "").toLowerCase();
    const isHtml200 =
      res.status === 200 &&
      type.startsWith("text/html") &&
      urlOrigin(res.url) === origin;
    if (!isHtml200) return null;

    let copy: Response;
    try {
      copy = res.clone();
    } catch {
      return null;
    }
    return (async () => {
      let html: string;
      try {
        html = await copy.text();
      } catch {
        return;
      }
      const saveable = isSavable(req, res, html, origin);
      try {
        await apply(
          {
            kind: "response",
            stamp: parseStamp(html),
            sentTick,
            isHtml200: true,
          },
          saveable.ok
            ? () => savePage(req.url, html, saveable.stamp)
            : undefined,
        );
      } catch {
        // The page still opens. D is already updated in memory, and the serve
        // rule checks every entry's stamp against it.
      }
    })();
  }

  async function navigate(req: RequestLike): Promise<Response> {
    const sentTick = bump();
    let res: Response;
    try {
      res = await options.fetch(req);
    } catch {
      return serveSaved(req);
    }
    // Headers are here: the browser gets the response now, and `settled()`
    // (so `waitUntil`) covers the read, the observation and the save.
    const work = observeDocument(req, res, sentTick);
    if (work) inBackground(work);
    return res;
  }

  async function postNavigate(req: RequestLike): Promise<Response> {
    bump();
    try {
      return await options.fetch(req);
    } catch {
      return Response.redirect(req.url, 303);
    }
  }

  async function action(req: RequestLike): Promise<Response> {
    bump();
    // A failed fetch rejects: the client sees what it would have seen.
    const res = await options.fetch(req);
    // Headers only: the body is never read.
    const redirected = res.headers.has(ACTION_REDIRECT_HEADER);
    try {
      await apply({ kind: "action", redirected });
    } catch {
      // D is null in memory already, so nothing is served from this worker.
    }
    return res;
  }

  async function staticFile(req: RequestLike): Promise<Response> {
    const statics = await caches.open(STATIC_CACHE);
    const key = cacheKey(req.url);
    const cacheFirst = new URL(req.url).pathname.startsWith("/_next/static/");
    if (cacheFirst) {
      const hit = await statics.match(key);
      if (hit) return hit;
    }
    bump();
    let res: Response;
    try {
      res = await options.fetch(req);
    } catch (error) {
      if (!cacheFirst) {
        const hit = await statics.match(key);
        if (hit) return hit;
      }
      throw error;
    }
    if (res.status === 200) {
      try {
        await statics.put(key, res.clone());
      } catch {
        // Not stored; served anyway.
      }
    }
    return res;
  }

  // One debounced document fetch per URL, one in flight.
  const pendingUrls = new Map<string, DebounceEntry>();

  function schedule(url: URL, stamp: Stamp): Promise<void> {
    const key = cacheKey(url.href);
    const existing = pendingUrls.get(key);
    if (existing) {
      existing.stamp = stamp;
      if (existing.phase === "fetching") existing.dirty = true;
      return existing.done;
    }
    const entry: DebounceEntry = {
      phase: "waiting",
      stamp,
      dirty: false,
      done: Promise.resolve(),
    };
    pendingUrls.set(key, entry);
    entry.done = (async () => {
      try {
        for (;;) {
          entry.phase = "waiting";
          await clock.wait(DEBOUNCE_MS);
          entry.phase = "fetching";
          entry.dirty = false;
          const saved = lastSaved.get(key);
          const fresh =
            saved !== undefined &&
            saved.stamp === entry.stamp.raw &&
            clock.now() - saved.at < RESAVE_WINDOW_MS;
          if (!fresh) await fetchDocument(url);
          if (!entry.dirty) return;
        }
      } finally {
        pendingUrls.delete(key);
      }
    })();
    return entry.done;
  }

  async function fetchDocument(url: URL) {
    const req = new Request(url, {
      redirect: "manual",
      headers: { Accept: "text/html" },
      credentials: "same-origin",
    });
    const sentTick = bump();
    try {
      const res = await options.fetch(req);
      await observeDocument(req, res, sentTick);
    } catch {
      // Offline or failed: nothing to save.
    }
  }

  function parseOpened(msg: unknown): { url: URL; stamp: Stamp } | null {
    if (typeof msg !== "object" || msg === null) return null;
    const { type, url, stamp } = msg as Record<string, unknown>;
    if (type !== "opened" || typeof url !== "string") return null;
    if (typeof stamp !== "string") return null;
    const parsedStamp = stampFromRaw(stamp);
    if (!parsedStamp) return null;
    let target: URL;
    try {
      target = new URL(url, origin);
    } catch {
      return null;
    }
    const asNavigation = {
      url: target.href,
      method: "GET",
      mode: "navigate",
      headers: new Headers(),
    };
    if (classify(asNavigation, origin) !== "navigate") return null;
    return { url: target, stamp: parsedStamp };
  }

  return {
    async handleFetch(req) {
      switch (classify(req, origin)) {
        case "navigate":
          return navigate(req);
        case "post-navigate":
          return postNavigate(req);
        case "action":
          return action(req);
        case "static":
          return staticFile(req);
        default:
          return null;
      }
    },

    async handleMessage(msg) {
      const opened = parseOpened(msg);
      if (!opened) return;
      // Rule 4 runs for every message, now; only the fetch is debounced.
      const observed = apply({ kind: "opened", stamp: opened.stamp }).catch(
        () => undefined,
      );
      const done = schedule(opened.url, opened.stamp);
      await observed;
      await done;
    },

    async settled() {
      for (;;) {
        const snapshot = tail;
        await Promise.all([snapshot, ...background]);
        if (tail === snapshot && background.size === 0) return;
      }
    },
  };
}

function urlOrigin(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

/** A stamp from its `<rev>.<hash>` text, validated by the shared parser. */
function stampFromRaw(raw: string): Stamp | null {
  if (!/^[A-Za-z0-9._-]+$/.test(raw)) return null;
  return parseStamp(`<html data-gate-stamp="${raw}">`);
}
