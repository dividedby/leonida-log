import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NOT_SAVED_HTML } from "./not-saved-page";
import { parseStamp } from "./stamp";

const globals = readFileSync(
  new URL("../../app/globals.css", import.meta.url),
  "utf8",
);
const bannerModule = readFileSync(
  new URL(
    "../../components/OfflineBanner/OfflineBanner.module.css",
    import.meta.url,
  ),
  "utf8",
);

function tokens(css: string, pattern: RegExp): Record<string, string> {
  const body = css.match(pattern)?.[1];
  if (body === undefined) throw new Error(`no match for ${pattern}`);
  return Object.fromEntries(
    [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]),
  );
}

const style = NOT_SAVED_HTML.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? "";
const pageLight = tokens(style, /:root\s*\{([^}]*)\}/);
const pageDark = tokens(
  style,
  /prefers-color-scheme:\s*dark\)\s*\{\s*:root\s*\{([^}]*)\}/,
);
const appLight = tokens(
  globals,
  /:root,\s*\[data-theme="light"\]\s*\{([^}]*)\}/,
);
const appDark = tokens(globals, /\n\[data-theme="dark"\]\s*\{([^}]*)\}/);

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const squash = (css: string) => css.replace(/\s+/g, " ").trim();

function declarations(css: string, selector: string): string[] {
  const escaped = selector.replace(/[.:]/g, "\\$&");
  const body = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
  return body.split(";").map(squash).filter(Boolean);
}

describe("NOT_SAVED_HTML", () => {
  it("says what the design says", () => {
    expect(NOT_SAVED_HTML).toContain("This page isn't saved on this phone.");
    expect(NOT_SAVED_HTML).toMatch(/<title>Not saved · Leonida Log<\/title>/);
    expect(NOT_SAVED_HTML).toMatch(/<html lang="en"/);
    expect(NOT_SAVED_HTML).toMatch(/<meta name="viewport"/);
  });

  it("has the Offline banner in a status region, and a Home link", () => {
    expect(NOT_SAVED_HTML).toMatch(
      /<div role="status">\s*<div class="banner">Offline<\/div>\s*<\/div>/,
    );
    expect(NOT_SAVED_HTML).toMatch(/<a [^>]*href="\/"[^>]*>Home<\/a>/);
  });

  it("is a 44px Home target", () => {
    expect(declarations(style, "a")).toContain("min-height: 44px");
  });

  it("carries no script, no stamp and no tab bar, so it can never be saved as a page", () => {
    expect(NOT_SAVED_HTML).not.toMatch(/<script/i);
    expect(NOT_SAVED_HTML).not.toMatch(/data-gate-stamp/);
    expect(parseStamp(NOT_SAVED_HTML)).toBeNull();
    expect(NOT_SAVED_HTML).not.toMatch(/<nav|<form|<img|<link/i);
  });

  it("is self-contained: no external fetch of any kind", () => {
    expect(NOT_SAVED_HTML).not.toMatch(/https?:\/\//);
    expect(style).not.toMatch(/@import|url\(/);
  });

  it("uses the app's font stack", () => {
    expect(style).toContain('"Work Sans", system-ui, sans-serif');
  });

  it("follows prefers-color-scheme only", () => {
    expect(style).toMatch(/@media \(prefers-color-scheme: dark\)/);
    expect(NOT_SAVED_HTML).not.toMatch(/data-theme/);
  });

  describe.each([
    ["light", pageLight, appLight],
    ["dark", pageDark, appDark],
  ])("%s colours", (_name, page, app) => {
    it.each(["--ground", "--ink", "--teal-fill", "--on-teal", "--pink-text"])(
      "%s equals the app's token",
      (name) => {
        expect(page[name]).toBeDefined();
        expect(page[name]).toBe(app[name]);
      },
    );

    it.each([
      ["--ink", "--ground"],
      ["--pink-text", "--ground"],
      ["--on-teal", "--teal-fill"],
    ])("%s on %s is at least 4.5:1", (fg, bg) => {
      expect(contrast(page[fg], page[bg])).toBeGreaterThanOrEqual(4.5);
    });
  });

  it("repeats the OfflineBanner's rules, so the strip looks the same", () => {
    for (const selector of [".banner", ".banner::before"]) {
      const wanted = declarations(bannerModule, selector);
      expect(wanted.length).toBeGreaterThan(0);
      expect(declarations(style, selector)).toEqual(wanted);
    }
  });
});
