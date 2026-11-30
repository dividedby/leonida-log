import { Children } from "react";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  progress: {
    currentMission: "tourist-trap" as string | null,
    spoilerMode: "safe",
    theme: "system",
  },
}));

vi.mock("server-only", () => ({}));
vi.mock("next/font/google", () => ({
  Anton: () => ({ variable: "anton" }),
  Work_Sans: () => ({ variable: "work-sans" }),
}));
vi.mock("@/lib/server/data", () => ({
  getRepository: () => ({ getProgress: () => state.progress }),
}));

const { default: RootLayout } = await import("./layout");
const { gateStamp } = await import("@/lib/offline/stamp-server");
const { OfflineBanner } =
  await import("@/components/OfflineBanner/OfflineBanner");
const { ReloadOnReconnect } =
  await import("@/components/ReloadOnReconnect/ReloadOnReconnect");
const { RegisterWorker } =
  await import("@/components/RegisterWorker/RegisterWorker");

const render = () => renderToStaticMarkup(RootLayout({ children: null }));

beforeEach(() => {
  vi.stubEnv("APP_REVISION", "abcdef0123456789");
  state.progress = {
    currentMission: "tourist-trap",
    spoilerMode: "safe",
    theme: "system",
  };
});
afterEach(() => vi.unstubAllEnvs());

describe("root layout", () => {
  it("renders the gate stamp on the html element", () => {
    const stamp = gateStamp({
      currentMission: "tourist-trap",
      spoilerMode: "safe",
    });
    expect(render()).toMatch(
      new RegExp(`<html [^>]*data-gate-stamp="${stamp}"`),
    );
  });

  it("changes the stamp with the mission and the spoiler mode, not the theme", () => {
    const stampOf = () => /data-gate-stamp="([^"]+)"/.exec(render())?.[1];
    const first = stampOf();
    state.progress = { ...state.progress, theme: "dark" };
    expect(stampOf()).toBe(first);
    state.progress = { ...state.progress, currentMission: "ambulance-chaser" };
    const second = stampOf();
    expect(second).not.toBe(first);
    state.progress = { ...state.progress, spoilerMode: "open" };
    expect(stampOf()).not.toBe(second);
  });

  it("stamps a visitor with no story position too", () => {
    state.progress = { ...state.progress, currentMission: null };
    expect(render()).toMatch(/data-gate-stamp="abcdef012345\.[0-9a-f]{32}"/);
  });

  it("still sets the theme from the same progress", () => {
    state.progress = { ...state.progress, theme: "dark" };
    expect(render()).toContain('data-theme="dark"');
  });

  it("mounts the worker registration once, after the online reload", () => {
    const body = (
      RootLayout({ children: <main /> }).props as {
        children: ReactElement<{ children: ReactElement[] }>;
      }
    ).children;
    const kids = Children.toArray(body.props.children) as ReactElement[];
    expect(kids.filter((kid) => kid.type === RegisterWorker)).toHaveLength(1);
    expect(kids.findIndex((kid) => kid.type === RegisterWorker)).toBe(
      kids.findIndex((kid) => kid.type === ReloadOnReconnect) + 1,
    );
  });

  it("puts the offline banner first in the body and registers the online reload once", () => {
    const body = (
      RootLayout({ children: <main /> }).props as {
        children: ReactElement<{ children: ReactElement[] }>;
      }
    ).children;
    const kids = Children.toArray(body.props.children) as ReactElement[];
    expect(kids[0].type).toBe(OfflineBanner);
    expect(kids.filter((kid) => kid.type === ReloadOnReconnect)).toHaveLength(
      1,
    );
  });
});
