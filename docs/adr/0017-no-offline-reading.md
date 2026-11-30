# 17. No offline reading; `/sw.js` stays as a cleanup stub

Date: 2026-11-29
Status: Accepted. Supersedes [ADR 0013](0013-offline-reading.md); the amendments it made to ADR 0001, 0002, 0005, 0010 and 0015 are reverted.

## Context

ADR 0013 added read-only offline reading: a service worker that saved opened pages and served them with no network, a gate stamp in every document, an "Offline" banner and disabled write controls. Steps 1 to 6 of [plans/v5.md](../plans/v5.md) were built and merged (the worker in PR #99, its registration in PR #109), and the worker was live on production. It never shipped in a tagged release: 0.4.0 is unreleased.

On 2026-11-29, after the everyday offline checks passed on the installed app, the owner ruled that the app does not need offline reading. The feature costs a second request-scoped progress read, a stamp on every page, a build step and a client guard on every write, to cover a use the owner does not have. The app stays online only, as ADR 0001 said.

Phones may already hold a registration for the worker. Removing the code is not enough: a registered worker keeps serving saved pages, from its own copy, until it updates itself or is told to leave.

## Decision

Remove offline reading and keep `/sw.js` as a small static cleanup stub.

- **Removed:** the worker and its logic (`sw/`, `lib/offline/`), the build step (`scripts/build-sw.mjs`, esbuild as a direct devDependency), the registration component, the gate stamp and `PageOpened`, the Offline banner and note, `ActionForm`, ChecklistRow's offline state, the request-scoped progress read (`requestProgress`), the two ESLint rules, the `html[data-offline]` CSS, and the glossary terms in CONTEXT.md. Pages read progress directly again and forms are plain `<form action>`.
- **Kept, as `public/sw.js` (committed, hand-written, no build):** a script with no `fetch`, `message` or `push` handler, so it serves and intercepts nothing. On `install` it calls `skipWaiting()`. On `activate` it claims its clients, deletes every cache whose name starts with `leonida-`, unregisters itself and navigates each open window to its own URL, so the page reloads without the worker. Nothing registers it any more, so a phone with no registration never installs it.
- **Why a stub and not just deleting the file:** a phone's worker checks `/sw.js` for an update on navigation. PR #111 shipped a worker that wipes and unregisters when it sees an update; the stub reaches phones that have not updated yet by the same path. A 404 on the update check is not reliably treated as "unregister" by browsers, so a missing file would strand a registered worker.
- **No page-side cleanup.** The Cloudflare Access app `leonida-log-sw-bypass` covers `gta.dvdby.cc/sw.js` (verified signed out: 200, `no-store`, JavaScript), so the update check is never answered with an Access redirect and the stub reaches every registered phone. A page-side `unregister` component was considered and left out for that reason.
- **Headers stay.** `next.config.ts` keeps the `/sw.js` rule (`Cache-Control: no-cache, no-store, must-revalidate`, JavaScript content type), and `deploy/image-smoke.sh` keeps checking it.

### Contract step (a later PR, not this one)

Delete `public/sw.js`, its `next.config.ts` header rule, the image-smoke check and the Cloudflare bypass, when both hold:

- at least 30 days have passed since the stub deployed, and
- the owner has confirmed no phone holds a registration (DevTools, Application, Service Workers, or one reinstall from the home screen).

The contract ships in a release after one that still has the stub, so a rollback (which restores the image, not later state) always has `/sw.js`. The same applies to deploying an older image than this one: an image without `/sw.js` strands a registered worker.

## Reverted

- ADR 0001: "No offline mode in v1" stands again.
- ADR 0002: the gate stamp extension and the note on the stamp reading `spoilerMode` are gone.
- ADR 0005: Access fronts every request again, a saved page included, since there are none.
- ADR 0010: "Online only" stands.
- ADR 0015: search has no offline behaviour and no ESLint exception.
- ADR 0013 stays as history with its Status line updated. [plans/v5.md](../plans/v5.md) is marked withdrawn and kept as a record.

## Consequences

- The app is online only. Every page reads progress directly; there is no gate stamp and no worker logic to keep in step with the gating.
- `/sw.js` is a temporary file with a recorded exit (the contract step). Until then `deploy/README.md` documents it, and the smoke check keeps it from being dropped by accident.
- If offline reading is ever wanted again it needs a new decision. ADR 0013 records the gating argument (a saved page must never outrun the current mission) that any such design has to meet.

## Update 2026-11-29: contract step done early

The owner confirmed the iPhone was the only device that used the site, that it opened the stub in Safari and in the home-screen app, and that the home-screen app was then deleted. With no other registrations to wait for, the 30-day wait was waived: `public/sw.js`, its `next.config.ts` header rule and test, the image-smoke check and the Access app `leonida-log-sw-bypass` are removed. The previous release (0.4.0) still serves the stub, so a rollback has it.
