import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// renderToStaticMarkup never runs effects and drops refs between renders, so
// capture the effects and keep refs per call position across renders.
const harness = vi.hoisted(() => ({
  effects: [] as (() => void | (() => void))[],
  effectIndex: 0,
  mounted: new Set<number>(),
  refs: [] as { current: unknown }[],
  refIndex: 0,
  pathname: "/map",
}));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  // A hook with a dependency list runs once here (every list in the component is []).
  useEffect: (effect: () => void | (() => void), deps?: unknown[]) => {
    const index = harness.effectIndex++;
    if (deps && harness.mounted.has(index)) return;
    harness.mounted.add(index);
    harness.effects.push(effect);
  },
  useRef: (initial: unknown) =>
    (harness.refs[harness.refIndex++] ??= { current: initial }),
}));
vi.mock("next/navigation", () => ({ usePathname: () => harness.pathname }));

const { PageOpened } = await import("./PageOpened");

class FakeContainer extends EventTarget {
  controller: { postMessage: ReturnType<typeof vi.fn> } | null = null;
}

let container: FakeContainer;

/** Render, then run this render's effects the way React would after commit. */
function commit(stamp: string) {
  harness.effects.length = 0;
  harness.effectIndex = 0;
  harness.refIndex = 0;
  renderToStaticMarkup(<PageOpened stamp={stamp} />);
  return harness.effects.map((effect) => effect());
}

const install = () => {
  container.controller = { postMessage: vi.fn() };
  container.dispatchEvent(new Event("controllerchange"));
  return container.controller.postMessage;
};

beforeEach(() => {
  harness.refs.length = 0;
  harness.mounted.clear();
  harness.pathname = "/map";
  container = new FakeContainer();
  vi.stubGlobal("window", { location: { search: "?a=1" } });
  vi.stubGlobal("navigator", { serviceWorker: container });
});
afterEach(() => vi.unstubAllGlobals());

describe("PageOpened", () => {
  it("posts the page when a worker already controls it", () => {
    const controller = { postMessage: vi.fn() };
    container.controller = controller;
    commit("s1");
    expect(controller.postMessage).toHaveBeenCalledExactlyOnceWith({
      type: "opened",
      url: "/map?a=1",
      stamp: "s1",
    });
  });

  it("posts the page when a worker takes control after mount (the first page after install)", () => {
    commit("s1");
    const post = install();
    expect(post).toHaveBeenCalledExactlyOnceWith({
      type: "opened",
      url: "/map?a=1",
      stamp: "s1",
    });
  });

  it("does not repeat a page already posted, on another controllerchange or a re-render", () => {
    const controller = { postMessage: vi.fn() };
    container.controller = controller;
    commit("s1");
    commit("s1");
    container.dispatchEvent(new Event("controllerchange"));
    expect(controller.postMessage).toHaveBeenCalledTimes(1);
  });

  it("posts the page the user is on when the controller changes, not the one at mount", () => {
    commit("s1");
    harness.pathname = "/stats";
    commit("s2");
    const post = install();
    expect(post).toHaveBeenCalledExactlyOnceWith({
      type: "opened",
      url: "/stats?a=1",
      stamp: "s2",
    });
  });

  it("stops listening on unmount", () => {
    const cleanups = commit("s1");
    for (const cleanup of cleanups) if (cleanup) (cleanup as () => void)();
    expect(install()).not.toHaveBeenCalled();
  });

  it("does nothing, and throws nothing, where there is no serviceWorker", () => {
    vi.stubGlobal("navigator", {});
    expect(() => commit("s1")).not.toThrow();
  });
});
