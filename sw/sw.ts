// The service worker entry (ADR 0013). Bundled into public/sw.js by
// scripts/build-sw.mjs; the logic lives in lib/offline/.
import { SW_KILLED } from "../lib/offline/kill-switch";
import { NOT_SAVED_HTML } from "../lib/offline/not-saved-page";
import type { WorkerScope } from "../lib/offline/sw-types";
import { wireWorker } from "../lib/offline/wire";

wireWorker(self as unknown as WorkerScope, {
  killed: SW_KILLED,
  fallbackHtml: NOT_SAVED_HTML,
});
