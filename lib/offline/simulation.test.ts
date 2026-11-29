import { describe, expect, it } from "vitest";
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
import { createHandler } from "./handler";
import { parseStamp, type Stamp } from "./stamp";
import { PAGES_CACHE, STAMP_HEADER, STATE_PATH } from "./sw-types";

// A seeded simulation of one phone and one server (ADR 0013, "Why no saved
// page is served ahead of the mission"). The server's mission changes by
// itself (another device) and through this phone's own server actions;
// requests are rendered and delivered in random order after random delays;
// `opened` messages are dropped at random; the phone goes offline at random.
//
// Invariant after every step: the device stamp D is null, or it is the stamp
// of the newest render (in server order) the worker has observed; and a saved
// page the worker serves offline carries exactly that stamp. This phone's own
// gate-changing action counts as an observed render with no stamp, so D must
// be null until a later render is observed.

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SEEDS = 20;
const STEPS = 300;
const PATHS = ["/", "/map", "/more", "/onboarding?chapter=2"];

interface Render {
  seq: number;
  /** Null for this phone's own gate-changing action: a change with no stamp. */
  stamp: Stamp | null;
}

interface Pending {
  kind: "doc" | "action";
  path: string;
  /** An action that changes the mission and ends in redirect(). */
  gate: boolean;
  /** Set once the server has handled it. */
  handled: boolean;
  render: Render | null;
  resolve: (res: Response) => void;
}

interface Totals {
  steps: number;
  nonNullD: number;
  served: number;
  probed: number;
  restarts: number;
  deliveredDocs: number;
  droppedMessages: number;
  actions: number;
}

async function simulate(seed: number, totals: Totals) {
  const rng = mulberry32(seed);
  const pick = <T>(items: T[]): T => items[Math.floor(rng() * items.length)];
  const otherMission = () => (mission + 1 + Math.floor(rng() * 3)) % 4;

  const caches = new FakeCaches();
  const failures: unknown[] = [];

  // The server.
  let mission = 0;
  let rev = 1;
  let renderSeq = 0;
  const currentStamp = () => stampOf(mission, `rev00000000${rev}`);

  // The newest render the worker has been told about.
  let observed: Render | null = null;
  const markObserved = (render: Render) => {
    if (!observed || render.seq > observed.seq) observed = render;
  };

  let now = 1_000_000;
  const pending: Pending[] = [];
  const messages: { render: Render; path: string }[] = [];
  const makeHandler = () =>
    createHandler({
      fetch: async (req) => {
        if (req.headers.has("x-sim-offline")) throw new TypeError("offline");
        const d = deferred<Response>();
        const url = new URL(req.url);
        pending.push({
          kind: req.method === "POST" ? "action" : "doc",
          path: url.pathname + url.search,
          gate: req.headers.has("x-sim-gate"),
          handled: false,
          render: null,
          resolve: d.resolve,
        });
        return d.promise;
      },
      caches,
      clock: { now: () => now, wait: async () => {} },
      origin: ORIGIN,
      fallbackHtml: "<html>offline</html>",
    });
  let handler = makeHandler();

  const track = (call: Promise<unknown>) => {
    call.catch((error) => failures.push(error));
    return call;
  };
  const quiesce = async () => {
    for (let i = 0; i < 3; i++) await flush();
    await handler.settled();
  };

  const persistedD = () => {
    const raw = caches.stores
      .get(PAGES_CACHE)
      ?.entries.get(ORIGIN + STATE_PATH)?.body;
    return raw ? (JSON.parse(raw) as { D: string | null }).D : null;
  };

  const check = async (where: string) => {
    const D = persistedD();
    if (D !== null) {
      expect(observed, `${where}: D set with nothing observed`).not.toBeNull();
      expect(D, `${where}: D is not the newest observed render`).toBe(
        observed!.stamp?.raw,
      );
      totals.nonNullD += 1;
    }
    // Label = content, for every saved page.
    const pages = caches.stores.get(PAGES_CACHE);
    for (const [key, entry] of pages?.entries ?? []) {
      if (key.endsWith(STATE_PATH)) continue;
      expect(
        new Headers(entry.headers).get(STAMP_HEADER),
        `${where}: ${key} is labelled with another stamp than its body's`,
      ).toBe(parseStamp(entry.body)?.raw);
    }
    // What would actually be served: ask the worker, offline, for every
    // page the phone could open. A 200 must carry the newest observed render.
    for (const path of PATHS) {
      const res = await handler.handleFetch(
        request(path, { headers: { "x-sim-offline": "1" } }),
      );
      if (res!.status !== 200) continue;
      expect(
        parseStamp(await res!.text())?.raw,
        `${where}: ${path} would be served, but is not the newest observed render`,
      ).toBe(observed?.stamp?.raw);
      totals.probed += 1;
    }
  };

  const handle = (p: Pending) => {
    p.handled = true;
    if (p.kind === "doc") {
      p.render = { seq: ++renderSeq, stamp: currentStamp() };
    } else if (p.gate) {
      mission = otherMission();
      p.render = { seq: ++renderSeq, stamp: null };
    }
  };

  const deliver = async (allowFaults: boolean) => {
    const ready = pending.filter((p) => p.handled);
    if (ready.length === 0) return;
    const p = pick(ready);
    pending.splice(pending.indexOf(p), 1);
    let res: Response;
    if (p.kind === "action") {
      if (p.gate) markObserved(p.render!);
      res = response("", p.path, {
        contentType: "text/x-component",
        headers: p.gate ? { "x-action-redirect": "/;push" } : {},
      });
    } else if (allowFaults && rng() < 0.1) {
      res =
        rng() < 0.5
          ? response("boom", p.path, { status: 500 })
          : response(null, p.path, {
              status: 0,
              type: "opaqueredirect",
              url: "",
            });
    } else {
      markObserved(p.render!);
      totals.deliveredDocs += 1;
      res = response(doc(p.render!.stamp!), p.path);
    }
    p.resolve(res);
    await quiesce();
  };

  const deliverMessage = async () => {
    if (messages.length === 0) return;
    const [message] = messages.splice(Math.floor(rng() * messages.length), 1);
    markObserved(message.render);
    track(
      handler.handleMessage({
        type: "opened",
        url: message.path,
        stamp: message.render.stamp!.raw,
      }),
    );
    await quiesce();
  };

  const steps = {
    async changeElsewhere() {
      mission = otherMission();
      if (rng() < 0.1) rev += 1;
    },
    async navigate() {
      track(handler.handleFetch(request(pick(PATHS))));
    },
    async act() {
      totals.actions += 1;
      const gate = rng() < 0.7;
      const headers: Record<string, string> = { "next-action": "x" };
      if (gate) headers["x-sim-gate"] = "1";
      track(
        handler.handleFetch(
          request(pick(PATHS), { method: "POST", mode: "cors", headers }),
        ),
      );
    },
    async render() {
      const open = pending.filter((p) => !p.handled);
      if (open.length > 0) handle(pick(open));
    },
    async deliver() {
      await deliver(true);
    },
    async rsc() {
      // An RSC render the page reports with an `opened` message, if it can.
      const render = { seq: ++renderSeq, stamp: currentStamp() };
      if (rng() < 0.3) totals.droppedMessages += 1;
      else messages.push({ render, path: pick(PATHS) });
    },
    deliverMessage,
    async restart() {
      // The worker is killed: requests it had in flight never answer, and a
      // new one starts over the same caches with its counters at zero.
      await quiesce();
      pending.length = 0;
      handler = makeHandler();
      totals.restarts += 1;
    },
    async offline() {
      const res = await handler.handleFetch(
        request(pick(PATHS), { headers: { "x-sim-offline": "1" } }),
      );
      await quiesce();
      if (res!.status !== 200) return;
      totals.served += 1;
      const served = parseStamp(await res!.text());
      const D = persistedD();
      expect(D, "a page was served while D is null").not.toBeNull();
      expect(served?.raw, "served a page that is not D").toBe(D);
      expect(D, "served a page behind the newest render").toBe(
        observed!.stamp?.raw,
      );
    },
  };
  const weights: [keyof typeof steps, number][] = [
    ["changeElsewhere", 0.05],
    ["navigate", 0.11],
    ["act", 0.04],
    ["render", 0.2],
    ["deliver", 0.28],
    ["rsc", 0.06],
    ["deliverMessage", 0.07],
    ["restart", 0.03],
    ["offline", 0.16],
  ];

  for (let step = 0; step < STEPS; step++) {
    now += 1000;
    let roll = rng();
    let name = weights[0][0];
    for (const [candidate, weight] of weights) {
      name = candidate;
      if (roll < weight) break;
      roll -= weight;
    }
    await steps[name]();
    totals.steps += 1;
    await check(`seed ${seed} step ${step} (${name})`);
  }

  // Drain: everything still in flight lands, in random order.
  for (
    let guard = 0;
    guard < 500 && (pending.length > 0 || messages.length > 0);
    guard++
  ) {
    await deliverMessage();
    for (const p of pending) if (!p.handled) handle(p);
    await deliver(true);
    await check(`seed ${seed} drain`);
  }
  expect(pending, `seed ${seed}: requests still in flight`).toEqual([]);
  expect(failures, `seed ${seed}: the handler rejected`).toEqual([]);

  // Liveness: with nothing in flight, the next page opened online is saved
  // and becomes D, so the phone does not stay at null.
  const final = track(handler.handleFetch(request("/map")));
  await flush();
  handle(pending[0]);
  await deliver(false);
  await final;
  expect(persistedD(), `seed ${seed}: D after a quiet navigation`).toBe(
    currentStamp().raw,
  );
  const saved = caches.stores.get(PAGES_CACHE)?.entries.get(`${ORIGIN}/map`);
  expect(
    saved && new Headers(saved.headers).get(STAMP_HEADER),
    `seed ${seed}: the page is saved`,
  ).toBe(currentStamp().raw);
}

describe("simulation: no saved page is served ahead of the mission", () => {
  it(`holds for ${SEEDS} seeds of ${STEPS} steps`, async () => {
    const totals: Totals = {
      steps: 0,
      nonNullD: 0,
      served: 0,
      probed: 0,
      restarts: 0,
      deliveredDocs: 0,
      droppedMessages: 0,
      actions: 0,
    };
    for (let seed = 1; seed <= SEEDS; seed++) await simulate(seed, totals);

    // Not vacuous: D is set, pages are served and the races occur.
    expect(totals.steps).toBe(SEEDS * STEPS);
    expect(totals.nonNullD).toBeGreaterThan(totals.steps * 0.1);
    expect(totals.served).toBeGreaterThan(SEEDS * 3);
    expect(totals.deliveredDocs).toBeGreaterThan(SEEDS * 10);
    expect(totals.droppedMessages).toBeGreaterThan(SEEDS);
    expect(totals.actions).toBeGreaterThan(SEEDS * 5);
    expect(totals.restarts).toBeGreaterThan(SEEDS);
    expect(totals.probed).toBeGreaterThan(SEEDS * 10);
  }, 30_000);
});
