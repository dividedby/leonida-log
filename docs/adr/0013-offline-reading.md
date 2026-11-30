# 13. Read-only offline reading from a service worker

Date: 2026-11-29
Status: Superseded 2026-11-29 by [ADR 0017](0017-no-offline-reading.md); withdrawn, never released in a tagged version. Accepted 2026-11-29 and amended [ADR 0001](0001-phone-first-pwa.md) and a line of [ADR 0010](0010-map-by-area.md); those amendments are reverted.

## Context

ADR 0001 said "No offline mode in v1: the app needs the server for progress writes", and ADR 0010 left offline as a separate later decision. The reason it needed a decision of its own is spoilers: every page is gated by the current mission (ADR 0002), so a saved page from an earlier mission would show the wrong content once the user has moved on. Another device can move the mission too.

Facts the decision rests on (verified against origin/main at 0003846, Next 16.4.6, React 19.3):

- Every page and the root layout are `force-dynamic` and read `progress` from SQLite. Next sends `private, no-cache, no-store` on dynamic pages. The Cache API ignores HTTP caching headers, so a service worker saves these pages on purpose.
- Signed out, every path, `/api/health` included, answers 302 to the Cloudflare Access login on another origin. The app has no login and does not verify the Access token (ADR 0005).
- On a soft navigation Next fetches an RSC payload. If that fetch throws, or answers something that is not `text/x-component` or not ok, Next falls back to a browser navigation (`fetch-server-response.js`).
- A server action that calls `redirect()` rejects the client promise with a redirect error; a failed fetch rejects with the fetch error. A client wrapper must rethrow everything that is not a network error.
- Writes today are `ChecklistRow` (a client component using `useOptimistic`) and five plain server-component forms: MarkDone, `/done`, the stat picker, the theme buttons and onboarding's save form.
- `progress.updatedAt` moves on theme writes too, so it is not a mission counter. `APP_REVISION` (the git SHA) is in the runtime environment.

## Decision

The phone can open the pages it has already opened while offline, read-only. A small service worker saves the HTML document of each page the user opens, labelled with a gate stamp the server renders into that same document, and serves it only while no network is reachable and only while its stamp is the newest this phone has seen.

### Owner rulings (2026-11-29)

- **Read-only offline.** Nothing is written offline: no queue, no sync.
- **Only pages you have opened are saved, network-first.** No fetching ahead. The network answers whenever there is one.
- **Wipe on any change to the current mission or spoiler mode.** All saved pages go, not just the stale ones.
- **The banner says "Offline".** Nothing more.
- **Write controls are disabled offline.**
- **Plan file:** `docs/plans/v5.md` (v4 is the Stats how-to plan).
- **Another device's change while this phone is offline:** accepted. Saved pages wipe as soon as the phone is next online and sees the new stamp. There is no N-day expiry.
- **Saved pages after a tick:** accepted. A saved page, the current one included, refreshes only when it is next opened online, so Home counts and map badges can be stale until then. No background re-fetch and no re-save after a write.
- **Not-saved page:** the "Offline" banner, then "This page isn't saved on this phone." and a link to Home.
- **Saved copies stand in only when there is no network.** A slow page waits, however long it takes, and a server error (5xx) passes through. "Offline" always means offline.

### Service worker: build and scope

- **Source in TypeScript.** Pure logic lives in `lib/offline/*.ts`, tested with Vitest like the rest of `lib/`; a thin entry `sw/sw.ts` wires it to the worker events. `scripts/build-sw.mjs` bundles the entry with esbuild into `public/sw.js` (one classic script, git-ignored); `build` runs it before `next build`. esbuild is already in the lockfile through tsx and vitest and becomes a direct devDependency. The entry declares the few worker event shapes it uses (`lib/offline/sw-types.ts`) rather than pulling `lib.webworker`, which conflicts with `lib.dom`.
- **Served as a static file at `/sw.js`, scope `/`.** `next.config.ts` sets `Content-Type: application/javascript; charset=utf-8` and `Cache-Control: no-cache, no-store, must-revalidate` on it, so neither the browser nor Cloudflare's edge keeps an old copy.
- **Registered from a client component in the root layout, production only,** with `updateViaCache: "none"`. Offline is tried locally with `pnpm build && pnpm start`, never in `pnpm dev`.
- **Update.** `install` calls `skipWaiting()`; `activate` deletes caches it does not know and calls `clients.claim()`. `sw.js` holds no build id, so most deploys leave it byte-identical and nothing reinstalls. Cache names carry a schema version (`leonida-pages-v1`, `leonida-static-v1`), bumped by hand only when the stored format changes.
- **Deploy wipe.** The gate stamp starts with the build revision, so the first stamped response after a deploy wipes the saved pages and the static cache. Until that first online visit the old pages and their old chunks stay together and still open offline.
- **Kill switch** (in `deploy/README.md`): ship a `sw.js` that deletes all caches and calls `registration.unregister()`.

### What is saved

Two caches.

- **`leonida-pages-v1`:** HTML documents of opened pages, plus one state entry holding the device stamp. Network-first: the network is asked first and the cache is used only when the request fails because there is no network.
- **`leonida-static-v1`:** `/_next/static/**` (JS, CSS, self-hosted fonts) cache-first, since the files are content-hashed; `/icon.svg`, `/icons/*` and `/manifest.webmanifest` network-first.

A pure `classify(request)` sorts requests into five classes. `navigate` is a same-origin GET navigation outside `/api/`, `/_next/`, `/cdn-cgi/` and `/sw.js`, handled network-first. `post-navigate` is a form POST made before hydration or without JS: it goes to the network, and on failure the worker answers 303 to the same URL, which loads the saved page; it is never saved. `static` is the files above. `action` is a same-origin `next-action` POST (a server action called from JS): the worker passes it to the network, looks at the response headers and returns the response untouched. It reads no body, saves nothing and answers nothing itself, so observing it is not caching it (rule 7 below). `ignore` is everything else and gets no `respondWith`: other methods, any request with an `RSC` header or `_rsc` query, `/api/**`, `/cdn-cgi/**`, `/_next/image` and cross-origin requests.

The cache key is origin, pathname and search with `_rsc` removed, and no hash. Onboarding's `?chapter=` steps are separate pages.

**Fallback.** On a network failure with no servable copy, the worker answers a fixed self-contained HTML page built into `sw.js`, status 503: the not-saved page.

### HTML only, no RSC caching

An RSC response depends on `Next-Router-State-Tree`, not just the URL (`/map/a` to `/map/b` sends a deeper patch than `/` to `/map/b`), and its format is a Next internal. The worker therefore saves one thing per page, its document:

- Offline, the RSC fetch fails natively, Next falls back to a browser navigation, and the worker answers that navigation from the pages cache.
- A page reached by soft navigation never produced a document, so each page renders a tiny client component, `PageOpened`. On mount, and when its URL or stamp changes, it posts `{ type: "opened", url, stamp }` to the worker. The worker fetches that URL's document itself (`redirect: "manual"`, `Accept: text/html`, same-origin credentials) and saves it under the normal rules. This is the page the user just opened, not a fetch ahead. The cost is one extra server render per soft navigation, debounced per URL (250 ms, one in flight) and skipped when the same URL was saved in the last 5 s with the same stamp.
- Nothing is re-saved after a write: the saved copy of the page the user is on shows the old tick until that page is next opened online (owner ruling).
- When a document is saved, the worker extracts every `/_next/static/...` URL from the HTML text it already holds (and bare `static/chunks|css|media/...` references in the inline flight data) and adds the missing files to the static cache, so chunks fetched before the worker took control are not lost.

### Never saved

A page is saved only if all of these hold (`isSavable`):

- the request is a GET, of class `navigate` or the worker's own save fetch;
- `response.status === 200`, `response.type === "basic"`, `response.redirected === false`, and the response URL has the request's origin and path;
- `Content-Type` starts with `text/html`;
- the body's `<html ...>` tag carries a well-formed `data-gate-stamp`. This is positive proof that our root layout rendered the body. A Cloudflare Access login page, an Access error page, a Cloudflare challenge or 5xx page and a page from a rolled-back image have no stamp and can never be saved, whatever their status or URL.

So POSTs (a form POST is never saved; a server action is class `action`, observed but never saved), non-200 responses, redirects (a navigation's 302 arrives as an `opaqueredirect`, status 0, and is handed back to the browser untouched), cross-origin responses and `/api` are each excluded by a rule with its own test row. A 5xx passes through unchanged and touches no cache.

### Gate stamp and wipe

- **The stamp.** `gateStamp = <rev>.<hash>`. `rev` is the first 12 characters of `APP_REVISION` (`dev` when unset). `hash` is the first 32 hex characters of SHA-256 over `APP_REVISION`, the current mission (empty when null) and the spoiler mode, newline-separated. `lib/offline/stamp-server.ts` (node:crypto) computes it; `lib/offline/stamp.ts` parses and compares and is shared with the worker. It names nothing: it is a digest of the reached mission.
- **One snapshot per request.** `lib/server/request.ts` exports `requestProgress = cache(() => getRepository().getProgress())` (React `cache`, request-scoped). The root layout and every page use it and nothing else to read progress while rendering. The layout renders `<html data-gate-stamp={stamp}>`; each page renders `<GateStamp />`, which passes the same stamp to `PageOpened`. The stamp in a document and the gating of its body come from the same single read, so a mission change during a render cannot produce a body gated at one mission and labelled with another. An ESLint `no-restricted-syntax` rule forbids `.getProgress(` in `app/**/page.tsx` and `app/layout.tsx`; server actions keep reading the repository directly.
- **Device state.** The worker holds `D`, the device stamp (newest stamp this phone has seen, or null), persisted in the pages cache; a tick counter; and `L`, the tick of the last observation. All state changes run through one promise queue, and every request the worker sends records its tick at send time. `observe(state, { stamp, sentTick })` is a pure reducer:
  1. `stamp === D`: keep; the response may be saved.
  2. `stamp !== D` and `sentTick > L`: the request was sent after every earlier observation arrived, so it was rendered after them. Wipe the pages cache, set `D = stamp`; the response may be saved.
  3. `stamp !== D` and `sentTick <= L`: the order of this render and the one behind `D` is unknown. Wipe, set `D = null`, do not save.
  4. An `opened` message with a stamp different from `D` (it came with an RSC render, send time unknown): wipe, set `D = null`. The document fetch it triggers is sent afterwards and settles `D` by rule 2.
  5. A same-origin 200 HTML document with no stamp (a rolled-back image, an edge interstitial): wipe, set `D = null`.
  6. In every case `L = now`. If the `rev` part changed, also delete the static cache.
  7. A same-origin server-action POST response (a `next-action` request) that carries Next's `x-action-redirect` header: wipe, set `D = null`, and `L = now` as in rule 6. A wipe only loses offline copies, so it is always safe, and the next stamped document sets `D` again. The header is set by `node_modules/next/dist/server/app-render/action-handler.js:267` (Next 16.4.6) and read by `node_modules/next/dist/client/components/router-reducer/reducers/server-action-reducer.js:107`; a fetch action's redirect is a 200 carrying it, not an HTTP redirect (`action-handler.js:861-865`).
- **Serve rule.** A saved entry is served only when `D !== null` and `entry.stamp === D`. The entry's stamp is read from its own body at save time and stored on the entry. A failed check deletes the entry and returns the fallback.
- `D = null` means nothing is served until a later request establishes a stamp. On worker start `D` is loaded and the counters restart at zero.

### Why no saved page is served ahead of the mission

Claim: every page served from the cache was gated with exactly the mission, spoiler mode and curated data that the server had at the newest render the worker has observed. A render is observed when the worker sees its stamp in a document it fetches or serves or in an `opened` message, and a change made on this phone is observed through its own server-action response (rule 7), whatever happens to the client afterwards. RSC responses are class `ignore`, so the worker learns their stamp only from `opened` messages, and a message can be lost (the tab is killed, a script errors). The claim does not cover a change the worker has not observed; see Consequences.

1. **Label = content.** An entry's stamp comes from its own body, and that body was gated from the same read that produced the stamp. SHA-256 makes distinct gate inputs give distinct stamps, and the revision is in the hash, so equal stamps also mean equal curated data.
2. **Serving checks the label.** The serve rule compares `entry.stamp` with `D` at serve time. It does not depend on a wipe having finished, so the wipe is a second line of defence, not the only one.
3. **`D` is never older than a conflicting observation.** `D` changes to a non-null value only by rule 2, whose request was sent after every earlier observation was received, hence rendered after them. Any later conflicting observation either was sent after (rule 2, `D` moves) or cannot be ordered (rules 3 to 5 and 7, `D = null`).
4. **Races.**
   - Rendered before a change, arrives after the wipe: its label is the old stamp. Rule 3 refuses to save it and nulls `D`; even if it were written, the serve rule rejects it.
   - A render that straddles the change: one snapshot, so the whole body and its label belong to one state.
   - `cache.put` landing after `caches.delete`: the queue orders them; if it did not, the entry's label fails the serve rule.
   - The worker killed between persisting `D` and deleting entries: either order is safe. New `D` with old entries is unservable; old `D` with no entries has nothing to serve.
   - A change made on this phone (Mark done, undoing a mission, onboarding): the gate-changing actions are `markMissionDone` (`app/actions.ts:64`) and the story-position save (`app/onboarding/actions.ts:17`, which is also how a mission is undone), and each ends in `redirect()`. Its own response carries `x-action-redirect`, so rule 7 wipes and nulls `D` as the response arrives, before the client navigates and whatever happens to the client after it (a killed tab, a lost message). A document request sent before that response arrived has `sentTick <= L` and is refused by rule 3. The destination page's `PageOpened` and its stamped document then set `D` again by rules 2 and 4. Ticks, stat levels and the theme do not redirect, so they leave the saved pages alone. A form posted without JS is a real 302 to a stamped document, which rule 2 or 3 handles.
   - A change made on another device: the next page this phone opens online, hard or soft, carries the new stamp, and rule 2 or 4 wipes.
   - Mission moved away and back (A, B, A): entries labelled A are valid again by definition (same gate inputs); entries labelled B were wiped or are unservable.
   - Storage evicted: `D` lives in the pages cache, so it goes with the entries and `D = null`.
5. **Limit no design can remove.** A change made on another device while this phone is offline or closed is unknown to the phone. Until its next online page load it shows what the server last told it. Accepted by the owner (ruling above), with no age limit.

Outside the worker's reach and unchanged from today: a tab left open keeps showing what it rendered until it navigates.

### Offline UI

- **Signal.** When the worker serves a saved document it adds `data-offline` to the `<html` tag (a string replace on the stored text). A client store, `lib/offline/store.ts` (`useSyncExternalStore`, server snapshot false), is offline when that attribute is present, `navigator.onLine` is false, or a write just failed for lack of network. `online` and `offline` events update it. On `online` with a document that was served from the cache, the page reloads once to get the fresh one.
- **OfflineBanner.** A client component in the root layout, `role="status"`, text "Offline", rendered only when the store is offline. Placement and look come from the mock step.
- **Disabled writes.** `ChecklistRow` sets `disabled || offline` on the checkbox. A new client `ActionForm { action, className?, children }` replaces the five plain `<form action={serverAction}>` uses and renders `<form><fieldset disabled={offline}>...</fieldset></form>`: a disabled fieldset natively disables every button inside it and leaves links (Cancel, Details) working. ESLint forbids a raw `<form` in `app/**` and `components/**` outside `ActionForm` and `ChecklistRow`, so a future write cannot skip the guard. Before hydration on a saved document, `html[data-offline]` CSS turns off pointer events on submit buttons and checkboxes, and a no-JS POST is answered by the worker's 303 back to the saved page.
- **A write attempted as the signal drops loses nothing.** Both `ChecklistRow` and `ActionForm` run the action through `guardAction` (`lib/offline/guard.ts`): if the store is offline the action is not called; otherwise it is called. On a `TypeError` (network) it probes `fetch("/api/health", { redirect: "manual", cache: "no-store" })`: a rejected probe marks the store offline (the banner appears, controls disable, `useOptimistic` returns the box to its saved state); an `opaqueredirect` means the Access session expired and the page reloads so the browser goes to the login; an OK probe rethrows, since it is a real error for `app/error.tsx`. Anything else, including Next's redirect error, is rethrown. The user never sees a tick that was not saved, and there is no typed input to lose.
- **Not-saved page.** The fallback the worker answers when there is no servable copy: the "Offline" banner, "This page isn't saved on this phone." and a link to Home.

### Cloudflare Access

- **Session expires while online.** A navigation's fetch returns an `opaqueredirect`, which the worker hands to the browser; it goes to the Access login on the other origin (outside the worker's scope) and returns through `/cdn-cgi/access/authorized` (class `ignore`). A redirect is not a network failure, so no saved page is shown. A soft navigation's RSC fetch follows the redirect cross-origin and fails, so Next falls back to a navigation, the case above. A write hits `guardAction`, which reloads. The worker's own save fetch gets an `opaqueredirect`: nothing is saved, no observation, no wipe.
- **Session expires while offline.** Nothing can check it (the cookie is HttpOnly and the server is unreachable). Saved pages keep opening, read-only. The first online navigation goes to the login; saved pages survive it and are checked against the stamp after sign-in. Accepted: the saved copies are the owner's own pages on the owner's phone.
- **The login page is never saved as an app page,** by four independent rules: it lives on another origin; `/cdn-cgi/**` is ignored; redirects and non-200 responses are never saved; and only a body carrying our `data-gate-stamp` is ever saved.
- The update check for `/sw.js` gets a 302 when signed out and fails quietly; the old worker stays.

### Rejected alternatives

- **Hand-written plain JS in `public/sw.js`, registered as a module worker** importing a sibling module that Vitest also imports. No build step or new dependency, but untyped, a second lint setup, and module workers are newer on Firefox.
- **A route handler (`app/sw.js/route.ts`).** It still needs a bundler and adds a dynamic route for what is a static file.
- **Caching RSC payloads** keyed by path plus a hash of the state tree. Soft navigations would stay soft offline, at the price of a second, version-fragile cache whose misses still need the document path. Not worth it for read-only offline reading.
- **An `epoch` integer column** bumped with the mission write and sent as a response header from `proxy.ts`. It gives ordering for free and could stamp RSC responses, but a proxy reads progress at a different instant than the render (the label can disagree with the body), needs better-sqlite3 inside the proxy bundle, needs a migration, and can repeat after a database restore or be skipped by a code path that forgets to bump it.
- **A cookie as the stamp.** A GET render cannot set one, so another device's change would never reach the phone.
- **One `submit` capture listener on `window`** that cancels submissions while offline, plus CSS. No component changes, but the controls are not truly `disabled`: keyboard and screen readers still reach them, which misses the owner's ruling that write controls are disabled.
- **Showing the saved copy after a timeout** (the design considered 4 s with no response), **or when the server returns 5xx with the phone online.** Both rejected by the owner: "Offline" always means offline.
- **Refreshing every saved page after a write, and expiring saved pages after N days.** Both rejected by the owner (rulings above).

## Amends

- **ADR 0001:** the Consequences line "No offline mode in v1: the app needs the server for progress writes" is replaced. The app has read-only offline reading of opened pages, and still needs the server for every write. The rest of ADR 0001 stands (Next.js, the PWA manifest and icons, phone-first). ADR 0001 carries a dated note pointing here.

Unchanged: ADR 0002's rule that nothing past the current mission is rendered (the gate stamp is how a saved page keeps it) and ADR 0005's hosting and Access arrangement (Access itself is unchanged; ADR 0005 is extended only for saved pages read offline). ADR 0010's "Online only, like v1 (ADR 0001). No service worker" bullet is superseded in the same way as ADR 0001's line: the Map's pages are saved like any other. ADR 0011's "online only" line (under Unchanged) restates ADR 0010's and needs no edit: it describes the Map's own behaviour, and this ADR's supersession of ADR 0010 covers it.

Extended: [ADR 0002](0002-spoiler-gating-by-current-mission.md) (a saved page keeps its gate through the gate stamp, and the stamp reads `spoilerMode`) and [ADR 0005](0005-hosting.md) (Access no longer fronts a saved page read offline). Both carry dated notes.

## Consequences

- Every page and the layout read progress through one request-scoped read, enforced by lint, and every page renders `GateStamp`. A new page that bypasses `requestProgress` breaks "label = content".
- One extra server render per soft navigation (from `PageOpened`), debounced. Small pages and one user.
- A write is never attempted offline and never queued; the user sees a disabled control, not a lost tick.
- Saved pages, the current one included, are stale after a tick (Home counts, map badges, the ticked box) until they are next opened online (owner ruling).
- **Known limit: a change the worker did not see.** A mission or spoiler-mode change made outside this phone's worker (another device) is unknown to the phone until the next stamped document it sees; the owner accepted this. Changes made on this phone do not depend on a message from the page: each gate-changing action's own response wipes the saved pages (rule 7). A lost `opened` message can still leave `D` behind after an RSC-only render, and the window closes on the next stamped document the worker sees.
- The offline tab taps depend on Next's RSC-failure fallback, an internal. A Next upgrade could change it; the failure mode is an error page offline, never a leak. Manual phone check 1 is re-run after each Next bump.
- The wipe on a gate-changing action depends on a second Next internal, the `x-action-redirect` header. If Next renames it, the effect is a missed wipe on this phone's own changes, not a crash: the serve rule and the next stamped document still catch it. A unit test pins the header name against the installed Next (plan v5 step 4), so a Next bump fails a test instead of passing silently.
- A saved page whose chunks were not all extracted renders but does not hydrate; the `html[data-offline]` CSS and the 303 rule keep it read-only.
- A bad worker behind Access is hard to debug on a phone. Registration is the last build step, the worker ignores everything it does not own, and the kill switch exists.
- `fieldset` changes layout: forms that are flex containers (`theme`, `actions`) move their class to the fieldset or take a reset, checked at 375px.
- If the shared Cloudflare security-headers rule ever adds a CSP it needs `worker-src 'self'`, and HTML-rewriting features (Rocket Loader, email obfuscation) stay off for this host.
- iOS can evict storage, which fails closed (nothing saved), and the installed app's storage is separate from Safari's.
- The plan and the manual phone check are in [plans/v5.md](../plans/v5.md).
