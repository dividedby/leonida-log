import type { DeviceState, Effect, Observation } from "./sw-types";

const NONE: Effect = { wipePages: false, wipeStatic: false, save: false };

/**
 * The reducer behind ADR 0013 rules 1 to 7. Pure: the handler applies the
 * effect to the caches. `state.tick` is not touched here; the handler counts
 * requests as it sends them.
 */
export function observe(
  state: DeviceState,
  obs: Observation,
): { state: DeviceState; effect: Effect } {
  switch (obs.kind) {
    case "action":
      // Rule 7. Without the header the action changed no gate: nothing seen.
      if (!obs.redirected) return { state, effect: NONE };
      return {
        state: { ...state, D: null, L: state.tick },
        effect: { ...NONE, wipePages: true },
      };

    case "opened": {
      // Rule 4: the render's send time is unknown, so a stamp that differs
      // from D can only null it. The document fetch it triggers settles D.
      const same = state.D?.raw === obs.stamp.raw;
      return seen(state, obs.stamp, {
        D: same ? state.D : null,
        wipePages: !same,
        save: false,
      });
    }

    case "response": {
      if (obs.stamp === null) {
        // Rule 5. Anything that is not a same-origin 200 document is no
        // observation at all.
        if (!obs.isHtml200) return { state, effect: NONE };
        return {
          state: { ...state, D: null, L: state.tick },
          effect: { ...NONE, wipePages: true },
        };
      }
      if (state.D?.raw === obs.stamp.raw) {
        // Rule 1.
        return seen(state, obs.stamp, {
          D: state.D,
          wipePages: false,
          save: true,
        });
      }
      if (obs.sentTick > state.L) {
        // Rule 2: sent after every earlier observation arrived, so rendered
        // after them.
        return seen(state, obs.stamp, {
          D: obs.stamp,
          wipePages: true,
          save: true,
        });
      }
      // Rule 3: the order against the render behind D is unknown.
      return seen(state, obs.stamp, {
        D: null,
        wipePages: true,
        save: false,
      });
    }
  }
}

/** Rule 6: `L = tick`, and a changed revision deletes the static cache. */
function seen(
  state: DeviceState,
  stamp: { rev: string },
  result: { D: DeviceState["D"]; wipePages: boolean; save: boolean },
): { state: DeviceState; effect: Effect } {
  return {
    state: {
      ...state,
      D: result.D,
      lastRev: stamp.rev,
      L: state.tick,
    },
    effect: {
      wipePages: result.wipePages,
      wipeStatic: state.lastRev !== null && state.lastRev !== stamp.rev,
      save: result.save,
    },
  };
}
