import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// renderToStaticMarkup never runs effects, so capture the ones components ask for.
const effects = vi.hoisted(() => [] as (() => void | (() => void))[]);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useEffect: (effect: () => void | (() => void)) => effects.push(effect),
}));

const { OfflinePreview } = await import("@/lib/offline/store");
const { OfflineBanner } =
  await import("@/components/OfflineBanner/OfflineBanner");
const { ReloadOnReconnect } = await import("./ReloadOnReconnect");

beforeEach(() => {
  effects.length = 0;
});

describe("the online reload", () => {
  it("is not registered by a banner, so the /components preview adds no listener", () => {
    renderToStaticMarkup(
      <OfflinePreview offline>
        <OfflineBanner />
      </OfflinePreview>,
    );
    renderToStaticMarkup(<OfflineBanner />);
    expect(effects).toHaveLength(0);
  });

  it("is registered once by ReloadOnReconnect, and its cleanup removes the listener", () => {
    const win = new EventTarget();
    const add = vi.spyOn(win, "addEventListener");
    const remove = vi.spyOn(win, "removeEventListener");
    vi.stubGlobal("window", win);
    try {
      renderToStaticMarkup(<ReloadOnReconnect />);
      expect(effects).toHaveLength(1);
      const cleanup = effects[0]() as () => void;
      expect(add).toHaveBeenCalledWith("online", expect.any(Function));
      cleanup();
      expect(remove).toHaveBeenCalledWith("online", expect.any(Function));
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
