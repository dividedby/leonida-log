import { describe, expect, it } from "vitest";
import { stampOf } from "./fixtures";
import { observe } from "./observe";
import type { DeviceState, Observation } from "./sw-types";

const A = stampOf(1, "revA00000000");
const B = stampOf(2, "revA00000000");
const OTHER_BUILD = stampOf(3, "revB00000000");

const NO_EFFECT = { wipePages: false, wipeStatic: false, save: false };

function state(over: Partial<DeviceState> = {}): DeviceState {
  return { D: A, lastRev: A.rev, tick: 10, L: 4, ...over };
}

function response(
  stamp: DeviceState["D"],
  sentTick: number,
  isHtml200 = true,
): Observation {
  return { kind: "response", stamp, sentTick, isHtml200 };
}

describe("observe rule 1: the stamp is the device stamp", () => {
  it("keeps D and lets the response be saved, without a wipe", () => {
    const { state: next, effect } = observe(state(), response(A, 3));
    expect(next.D?.raw).toBe(A.raw);
    expect(effect).toEqual({ ...NO_EFFECT, save: true });
  });

  it("applies whatever the send tick was, old or new", () => {
    for (const sentTick of [1, 4, 9]) {
      const { effect } = observe(state(), response(A, sentTick));
      expect(effect).toEqual({ ...NO_EFFECT, save: true });
    }
  });
});

describe("observe rule 2: a different stamp sent after the last observation", () => {
  it("wipes the pages, adopts the stamp and lets the response be saved", () => {
    const { state: next, effect } = observe(state(), response(B, 5));
    expect(next.D?.raw).toBe(B.raw);
    expect(effect).toEqual({ ...NO_EFFECT, wipePages: true, save: true });
  });

  it("adopts a stamp when D is null", () => {
    const { state: next, effect } = observe(state({ D: null }), response(A, 5));
    expect(next.D?.raw).toBe(A.raw);
    expect(effect.save).toBe(true);
  });
});

describe("observe rule 3: a different stamp sent no later than the last observation", () => {
  it.each([
    ["equal to L", 4],
    ["before L", 2],
  ])("wipes, nulls D and refuses to save (sent tick %s)", (_name, sentTick) => {
    const { state: next, effect } = observe(state(), response(B, sentTick));
    expect(next.D).toBeNull();
    expect(effect).toEqual({ ...NO_EFFECT, wipePages: true });
  });

  it("does the same when D is already null", () => {
    const { state: next, effect } = observe(state({ D: null }), response(B, 4));
    expect(next.D).toBeNull();
    expect(effect.save).toBe(false);
  });
});

describe("observe rule 4: an opened message", () => {
  it("with a different stamp wipes and nulls D, and saves nothing", () => {
    const { state: next, effect } = observe(state(), {
      kind: "opened",
      stamp: B,
    });
    expect(next.D).toBeNull();
    expect(effect).toEqual({ ...NO_EFFECT, wipePages: true });
  });

  it("with D null wipes and leaves D null", () => {
    const { state: next, effect } = observe(state({ D: null }), {
      kind: "opened",
      stamp: A,
    });
    expect(next.D).toBeNull();
    expect(effect).toEqual({ ...NO_EFFECT, wipePages: true });
  });

  it("with the device stamp changes nothing but L", () => {
    const { state: next, effect } = observe(state(), {
      kind: "opened",
      stamp: A,
    });
    expect(next.D?.raw).toBe(A.raw);
    expect(effect).toEqual(NO_EFFECT);
  });
});

describe("observe rule 5: a same-origin 200 HTML document with no stamp", () => {
  it("wipes and nulls D", () => {
    const { state: next, effect } = observe(state(), response(null, 9));
    expect(next.D).toBeNull();
    expect(effect).toEqual({ ...NO_EFFECT, wipePages: true });
  });

  it("keeps lastRev", () => {
    const { state: next } = observe(state(), response(null, 9));
    expect(next.lastRev).toBe(A.rev);
  });

  it("is not an observation when the response is not a 200 HTML document", () => {
    const before = state();
    const { state: next, effect } = observe(before, response(null, 9, false));
    expect(next).toEqual(before);
    expect(effect).toEqual(NO_EFFECT);
  });
});

describe("observe rule 6: L and the build revision", () => {
  it.each<[string, Observation]>([
    ["rule 1", response(A, 9)],
    ["rule 2", response(B, 9)],
    ["rule 3", response(B, 1)],
    ["rule 4", { kind: "opened", stamp: B }],
    ["rule 5", response(null, 9)],
    ["rule 7", { kind: "action", redirected: true }],
  ])("sets L to the current tick (%s)", (_name, obs) => {
    expect(observe(state({ tick: 12, L: 4 }), obs).state.L).toBe(12);
  });

  it("leaves tick alone", () => {
    expect(observe(state({ tick: 12 }), response(B, 9)).state.tick).toBe(12);
  });

  it.each<[string, Observation]>([
    ["a rule 2 response", response(OTHER_BUILD, 9)],
    ["a rule 3 response", response(OTHER_BUILD, 1)],
    ["an opened message", { kind: "opened", stamp: OTHER_BUILD }],
  ])("deletes the static cache when %s changes the revision", (_name, obs) => {
    const { state: next, effect } = observe(state(), obs);
    expect(effect.wipeStatic).toBe(true);
    expect(next.lastRev).toBe(OTHER_BUILD.rev);
  });

  it("does so when D is null, as after a wipe", () => {
    const { state: next, effect } = observe(state({ D: null }), {
      kind: "opened",
      stamp: OTHER_BUILD,
    });
    expect(effect.wipeStatic).toBe(true);
    expect(next.lastRev).toBe(OTHER_BUILD.rev);
  });

  it("keeps the static cache when the revision is unchanged", () => {
    expect(observe(state(), response(B, 9)).effect.wipeStatic).toBe(false);
  });

  it("keeps the static cache the first time a revision is seen", () => {
    const { state: next, effect } = observe(
      state({ D: null, lastRev: null }),
      response(A, 9),
    );
    expect(effect.wipeStatic).toBe(false);
    expect(next.lastRev).toBe(A.rev);
  });

  it("never nulls lastRev, wipe or not", () => {
    for (const obs of [
      response(B, 1),
      response(null, 9),
      { kind: "action", redirected: true } as const,
      { kind: "opened", stamp: B } as const,
    ]) {
      expect(observe(state(), obs).state.lastRev).toBe(A.rev);
    }
  });
});

describe("observe rule 7: a server action response", () => {
  it("with x-action-redirect wipes and nulls D without any opened message", () => {
    const { state: next, effect } = observe(state(), {
      kind: "action",
      redirected: true,
    });
    expect(next.D).toBeNull();
    expect(next.L).toBe(10);
    expect(effect).toEqual({ ...NO_EFFECT, wipePages: true });
  });

  it("without the header changes nothing", () => {
    const before = state();
    const { state: next, effect } = observe(before, {
      kind: "action",
      redirected: false,
    });
    expect(next).toEqual(before);
    expect(effect).toEqual(NO_EFFECT);
  });

  it("makes a document sent before the response lose to rule 3", () => {
    // Sent at tick 8, the action's response then arrives at tick 10.
    const afterAction = observe(state({ tick: 10 }), {
      kind: "action",
      redirected: true,
    }).state;
    const { state: next, effect } = observe(afterAction, response(B, 8));
    expect(next.D).toBeNull();
    expect(effect.save).toBe(false);
  });
});
