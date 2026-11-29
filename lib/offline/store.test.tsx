import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  OfflinePreview,
  getServerSnapshot,
  getSnapshot,
  reloadWhenBackOnline,
  setOffline,
  subscribe,
  useOffline,
} from "./store";

// The suite runs in node: stand in for the three browser globals the store reads.
let win: EventTarget;
let nav: { onLine: boolean };
let savedPage: boolean;

beforeEach(() => {
  win = new EventTarget();
  nav = { onLine: true };
  savedPage = false;
  vi.stubGlobal("window", win);
  vi.stubGlobal("navigator", nav);
  vi.stubGlobal("document", {
    documentElement: {
      hasAttribute: (name: string) => savedPage && name === "data-offline",
    },
  });
});

afterEach(() => {
  setOffline(false);
  vi.unstubAllGlobals();
});

const fire = (type: "online" | "offline") => win.dispatchEvent(new Event(type));

describe("offline store", () => {
  it("renders online on the server, so hydration matches", () => {
    expect(getServerSnapshot()).toBe(false);
  });

  it("follows navigator.onLine", () => {
    expect(getSnapshot()).toBe(false);
    nav.onLine = false;
    expect(getSnapshot()).toBe(true);
  });

  it("notifies subscribers on online and offline events until they unsubscribe", () => {
    const listener = vi.fn();
    const unsubscribe = subscribe(listener);
    fire("offline");
    fire("online");
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    fire("offline");
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["with no network", false],
    ["while the browser still reports a connection", true],
  ])("is offline on a saved page %s", (_name, onLine) => {
    savedPage = true;
    nav.onLine = onLine;
    expect(getSnapshot()).toBe(true);
  });

  it("is offline after a write failed, until the online event clears it", () => {
    const listener = vi.fn();
    const unsubscribe = subscribe(listener);
    setOffline(true);
    expect(getSnapshot()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
    fire("online");
    expect(getSnapshot()).toBe(false);
    unsubscribe();
  });
});

describe("reloadWhenBackOnline", () => {
  it("reloads a saved page once when the connection returns", () => {
    savedPage = true;
    const reload = vi.fn();
    const stop = reloadWhenBackOnline(reload);
    fire("online");
    fire("online");
    expect(reload).toHaveBeenCalledTimes(1);
    stop();
  });

  it("leaves a live page alone, even one a failed write marked offline", () => {
    const reload = vi.fn();
    const stop = reloadWhenBackOnline(reload);
    setOffline(true);
    fire("online");
    expect(reload).not.toHaveBeenCalled();
    stop();
  });

  it("stops listening when cleaned up", () => {
    savedPage = true;
    const reload = vi.fn();
    reloadWhenBackOnline(reload)();
    fire("online");
    expect(reload).not.toHaveBeenCalled();
  });
});

describe("OfflinePreview", () => {
  const Probe = () => <i>{useOffline() ? "offline" : "online"}</i>;
  const html = (offline?: boolean) =>
    renderToStaticMarkup(
      offline === undefined ? (
        <Probe />
      ) : (
        <OfflinePreview offline={offline}>
          <Probe />
        </OfflinePreview>
      ),
    );

  it("shows its value to everything inside, whatever the store says", () => {
    expect(html(true)).toBe("<i>offline</i>");
    nav.onLine = false;
    expect(html(false)).toBe("<i>online</i>");
  });

  it("leaves the global store alone", () => {
    html(true);
    expect(getSnapshot()).toBe(false);
    expect(html()).toBe("<i>online</i>");
  });
});
