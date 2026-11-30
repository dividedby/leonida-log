// Cleanup stub (ADR 0017). The app no longer registers a service worker. This
// file stays so a phone that registered the short-lived offline worker (ADR
// 0013) and has not updated yet still picks it up: the browser re-fetches
// /sw.js on navigation, and this script removes the old worker's caches,
// unregisters itself and reloads open windows. It has no fetch, message or push
// handler, so it never serves or intercepts anything. Safe to run twice.
//
// Remove this file, its header rule in next.config.ts, the image-smoke check and
// the Cloudflare bypass once at least 30 days have passed since it deployed and
// the owner has confirmed no phone holds a registration (deploy/README.md).

self.addEventListener("install", function () {
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(cleanup());
});

// Each step runs even if an earlier one fails, so one error cannot leave the
// old caches or the registration behind.
async function cleanup() {
  await attempt(function () {
    return self.clients.claim();
  });
  await attempt(async function () {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter(function (key) {
          return key.indexOf("leonida-") === 0;
        })
        .map(function (key) {
          return caches.delete(key);
        }),
    );
  });
  await attempt(function () {
    return self.registration.unregister();
  });
  await attempt(async function () {
    const windows = await self.clients.matchAll({
      type: "window",
      includeUncontrolled: true,
    });
    await Promise.all(
      windows.map(function (client) {
        return attempt(function () {
          return client.navigate(client.url);
        });
      }),
    );
  });
}

async function attempt(step) {
  try {
    await step();
  } catch (error) {
    // Nothing to report to: the next step still runs.
  }
}
