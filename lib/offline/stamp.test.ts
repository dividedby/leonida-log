import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseStamp, sameRevision, sameStamp } from "./stamp";

vi.mock("server-only", () => ({}));
vi.mock("next/font/google", () => ({
  Anton: () => ({ variable: "anton" }),
  Work_Sans: () => ({ variable: "work-sans" }),
}));
vi.mock("@/lib/server/data", () => ({
  getRepository: () => ({
    getProgress: () => ({
      currentMission: "tourist-trap",
      spoilerMode: "safe",
      theme: "dark",
    }),
  }),
}));

const HASH = "0123456789abcdef0123456789abcdef";
const html = (attrs: string, body = "") =>
  `<!DOCTYPE html><html ${attrs}><head></head><body>${body}</body></html>`;

afterEach(() => vi.unstubAllEnvs());

describe("parseStamp", () => {
  it("reads the stamp from a real rendered root layout", async () => {
    vi.stubEnv("APP_REVISION", "abcdef0123456789");
    const { default: RootLayout } = await import("@/app/layout");
    const { gateStamp } = await import("./stamp-server");
    const markup = renderToStaticMarkup(
      RootLayout({ children: createElement("p", null, "hi") }),
    );
    const expected = gateStamp({
      currentMission: "tourist-trap",
      spoilerMode: "safe",
    });
    expect(parseStamp(markup)).toEqual({
      rev: "abcdef012345",
      hash: expected.split(".")[1],
      raw: expected,
    });
    // The cold import of the layout can pass 5 s when the machine is loaded.
  }, 30_000);

  it("returns the revision, hash and raw value", () => {
    expect(
      parseStamp(html(`lang="en" data-gate-stamp="v1.2-x.${HASH}" class="a"`)),
    ).toEqual({ rev: "v1.2-x", hash: HASH, raw: `v1.2-x.${HASH}` });
  });

  it("accepts single quotes and an attribute before and after", () => {
    expect(
      parseStamp(`<html a="1" data-gate-stamp='dev.${HASH}' b>`)?.raw,
    ).toBe(`dev.${HASH}`);
  });

  it("is not fooled by a `>` inside another attribute's value", () => {
    expect(
      parseStamp(`<html title="a>b" data-gate-stamp="dev.${HASH}">`)?.raw,
    ).toBe(`dev.${HASH}`);
  });

  it.each([
    [
      "only in the body",
      html(`lang="en"`, `<div data-gate-stamp="dev.${HASH}">`),
    ],
    ["only as text", html(`lang="en"`, `data-gate-stamp="dev.${HASH}"`)],
    [
      "on a non-html element",
      `<body data-gate-stamp="dev.${HASH}"><html lang="en">`,
    ],
    ["on an element named like html", `<htmlx data-gate-stamp="dev.${HASH}">`],
    [
      "only on a later html tag",
      `<html lang="en"><html data-gate-stamp="dev.${HASH}">`,
    ],
    [
      "in a data attribute of another name",
      html(`x-data-gate-stamp="dev.${HASH}"`),
    ],
    ["absent", html(`lang="en"`)],
    ["an empty document", ""],
    ["no html tag", `<p data-gate-stamp="dev.${HASH}">`],
    ["an empty value", html(`data-gate-stamp=""`)],
    ["a bare attribute", html(`data-gate-stamp`)],
    ["a short hash", html(`data-gate-stamp="dev.${HASH.slice(1)}"`)],
    ["a long hash", html(`data-gate-stamp="dev.${HASH}0"`)],
    ["an uppercase hash", html(`data-gate-stamp="dev.${HASH.toUpperCase()}"`)],
    ["a non-hex hash", html(`data-gate-stamp="dev.${"g".repeat(32)}"`)],
    ["no revision", html(`data-gate-stamp=".${HASH}"`)],
    [
      "a revision past 12 characters",
      html(`data-gate-stamp="${"a".repeat(13)}.${HASH}"`),
    ],
    ["a revision with a bad character", html(`data-gate-stamp="de v.${HASH}"`)],
    ["no dot", html(`data-gate-stamp="dev${HASH}"`)],
    ["padding around the value", html(`data-gate-stamp=" dev.${HASH} "`)],
    ["a trailing newline", html(`data-gate-stamp="dev.${HASH}\n"`)],
    [
      "a duplicate attribute",
      html(`data-gate-stamp="dev.${HASH}" data-gate-stamp="dev.${HASH}"`),
    ],
    [
      "a duplicate attribute with different values",
      html(`data-gate-stamp="dev.${HASH}" data-gate-stamp="rev.${HASH}"`),
    ],
  ])("is null for %s", (_name, markup) => {
    expect(parseStamp(markup)).toBeNull();
  });
});

describe("sameStamp", () => {
  const a = parseStamp(html(`data-gate-stamp="rev1.${HASH}"`));
  const sameAgain = parseStamp(
    html(`lang="en" data-gate-stamp="rev1.${HASH}"`),
  );
  const otherHash = parseStamp(
    html(`data-gate-stamp="rev1.${"f".repeat(32)}"`),
  );
  const otherRev = parseStamp(html(`data-gate-stamp="rev2.${HASH}"`));

  it("is true for equal stamps and false for any difference", () => {
    expect(sameStamp(a, sameAgain)).toBe(true);
    expect(sameStamp(a, otherHash)).toBe(false);
    expect(sameStamp(a, otherRev)).toBe(false);
  });

  it("is false when either side is missing, even both", () => {
    expect(sameStamp(a, null)).toBe(false);
    expect(sameStamp(null, a)).toBe(false);
    expect(sameStamp(null, null)).toBe(false);
  });
});

describe("sameRevision", () => {
  const a = parseStamp(html(`data-gate-stamp="rev1.${HASH}"`));

  it("compares the revision part only", () => {
    const otherHash = parseStamp(
      html(`data-gate-stamp="rev1.${"f".repeat(32)}"`),
    );
    const otherRev = parseStamp(html(`data-gate-stamp="rev2.${HASH}"`));
    expect(sameRevision(a, otherHash)).toBe(true);
    expect(sameRevision(a, otherRev)).toBe(false);
  });

  it("is false when either side is missing", () => {
    expect(sameRevision(a, null)).toBe(false);
    expect(sameRevision(null, a)).toBe(false);
    expect(sameRevision(null, null)).toBe(false);
  });
});
