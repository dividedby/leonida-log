// Connects the worker events to the handler (ADR 0013). No Node imports: this
// is bundled into public/sw.js by scripts/build-sw.mjs.
import { createHandler } from "./handler";
import { classify } from "./rules";
import { PAGES_CACHE, STATIC_CACHE, type WorkerScope } from "./sw-types";

export interface WireOptions {
  /** Retire this worker: delete every cache, unregister and reload the windows. */
  killed: boolean;
  fallbackHtml: string;
}

/** Whether a message has the shape of an `OpenedMessage`; the handler checks the rest. */
function isOpenedShape(data: unknown): boolean {
  if (typeof data !== "object" || data === null) return false;
  const { type, url, stamp } = data as Record<string, unknown>;
  return (
    type === "opened" && typeof url === "string" && typeof stamp === "string"
  );
}

export function wireWorker(scope: WorkerScope, options: WireOptions): void {
  scope.addEventListener("install", (event) => {
    event.waitUntil(scope.skipWaiting());
  });

  if (options.killed) {
    scope.addEventListener("activate", (event) => {
      event.waitUntil(retire(scope));
    });
    return;
  }

  scope.addEventListener("activate", (event) => {
    event.waitUntil(
      (async () => {
        try {
          const known = [PAGES_CACHE, STATIC_CACHE];
          for (const name of await scope.caches.keys()) {
            if (!known.includes(name)) await scope.caches.delete(name);
          }
        } catch {
          // A failed cleanup must not stop the worker from taking over.
        }
        await scope.clients.claim();
      })(),
    );
  });

  const origin = scope.location.origin;
  const handler = createHandler({
    fetch: (req) => scope.fetch(req as Request),
    caches: scope.caches,
    clock: {
      now: () => Date.now(),
      wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    },
    origin,
    fallbackHtml: options.fallbackHtml,
  });
  // Chained after the work it covers, never called at dispatch: `settled()`
  // run early would resolve at once and let the browser stop the worker
  // while a page is still being read and saved.
  const settle = () => handler.settled();

  scope.addEventListener("fetch", (event) => {
    let response: Promise<Response>;
    // Everything up to `respondWith` is synchronous. A throw (an unparseable
    // URL) or an ignored class leaves the request to the browser.
    try {
      if (classify(event.request, origin) === "ignore") return;
      response = handler
        .handleFetch(event.request)
        .then((res) => res ?? scope.fetch(event.request));
    } catch {
      return;
    }
    event.respondWith(response);
    event.waitUntil(response.then(settle, settle));
  });

  scope.addEventListener("message", (event) => {
    if (!isOpenedShape(event.data)) return;
    event.waitUntil(handler.handleMessage(event.data).then(settle, settle));
  });
}

/** The killed worker's activation: every step is tried, none can fail it. */
async function retire(scope: WorkerScope): Promise<void> {
  try {
    for (const name of await scope.caches.keys()) {
      try {
        await scope.caches.delete(name);
      } catch {
        // Keep deleting the others.
      }
    }
  } catch {
    // Unlistable storage: still unregister.
  }
  try {
    await scope.registration.unregister();
  } catch {
    // Still reload the windows.
  }
  try {
    const windows = await scope.clients.matchAll({
      type: "window",
      includeUncontrolled: true,
    });
    for (const client of windows) {
      try {
        await client.navigate(client.url);
      } catch {
        // A window that cannot be reloaded stays as it is.
      }
    }
  } catch {
    // No window list: nothing to reload.
  }
}
