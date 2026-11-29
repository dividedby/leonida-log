import { describe, expect, it } from "vitest";
import {
  ACCESS_LOGIN_HTML,
  doc,
  ORIGIN,
  request,
  response,
  stampOf,
} from "./fixtures";
import { cacheKey, classify, isSavable } from "./rules";

describe("classify", () => {
  it.each([
    ["a page navigation", "/", {}, "navigate"],
    ["a nested page navigation", "/map/vice-city?x=1", {}, "navigate"],
    ["the onboarding step", "/onboarding?chapter=2", {}, "navigate"],
    ["a form POST navigation", "/done", { method: "POST" }, "post-navigate"],
    [
      "a server action POST",
      "/",
      {
        method: "POST",
        mode: "cors",
        headers: { "next-action": "abc123" },
      },
      "action",
    ],
    [
      "a server action POST with the header in other case",
      "/more",
      { method: "POST", mode: "cors", headers: { "Next-Action": "abc" } },
      "action",
    ],
    [
      "a server action POST that is also a navigation",
      "/more",
      { method: "POST", headers: { "next-action": "abc" } },
      "action",
    ],
    [
      "a hashed script",
      "/_next/static/chunks/app-1a2b.js",
      { mode: "no-cors" },
      "static",
    ],
    [
      "a self-hosted font",
      "/_next/static/media/work-sans.woff2",
      { mode: "cors" },
      "static",
    ],
    ["the icon", "/icon.svg", { mode: "no-cors" }, "static"],
    ["a PWA icon", "/icons/icon-192.png", { mode: "no-cors" }, "static"],
    ["the manifest", "/manifest.webmanifest", { mode: "cors" }, "static"],
    [
      "an RSC fetch (RSC header)",
      "/map",
      { mode: "cors", headers: { RSC: "1" } },
      "ignore",
    ],
    ["an RSC fetch (_rsc query)", "/map?_rsc=abc", { mode: "cors" }, "ignore"],
    [
      "an RSC fetch even as a navigation-looking request",
      "/map?_rsc=abc",
      {},
      "ignore",
    ],
    ["the health probe", "/api/health", { mode: "cors" }, "ignore"],
    ["an api navigation", "/api/anything", {}, "ignore"],
    [
      "an api POST with a next-action header",
      "/api/anything",
      { method: "POST", headers: { "next-action": "x" } },
      "ignore",
    ],
    ["the Access return path", "/cdn-cgi/access/authorized", {}, "ignore"],
    ["the worker script", "/sw.js", { mode: "same-origin" }, "ignore"],
    ["the image optimizer", "/_next/image?url=%2Fa.png&w=64", {}, "ignore"],
    ["a Next internal that is not static", "/_next/data/x.json", {}, "ignore"],
    ["a non-navigation GET of a page", "/", { mode: "cors" }, "ignore"],
    ["a PUT", "/", { method: "PUT" }, "ignore"],
    ["a DELETE", "/", { method: "DELETE", mode: "cors" }, "ignore"],
    [
      "a non-navigation POST without the header",
      "/",
      { method: "POST", mode: "cors" },
      "ignore",
    ],
    [
      "a POST to a static path",
      "/_next/static/chunks/a.js",
      { method: "POST", mode: "cors" },
      "ignore",
    ],
  ])("%s", (_name, path, init, expected) => {
    expect(classify(request(path, init), ORIGIN)).toBe(expected);
  });

  it.each([
    ["a cross-origin navigation", "https://other.example"],
    ["a cross-origin script", "https://cdn.example"],
    ["the Access login on another origin", "https://team.cloudflareaccess.com"],
  ])("%s is ignored", (_name, origin) => {
    expect(classify(request("/_next/static/a.js", { origin }), ORIGIN)).toBe(
      "ignore",
    );
    expect(classify(request("/", { origin }), ORIGIN)).toBe("ignore");
    expect(
      classify(
        request("/", {
          origin,
          method: "POST",
          headers: { "next-action": "x" },
        }),
        ORIGIN,
      ),
    ).toBe("ignore");
  });
});

describe("cacheKey", () => {
  it.each([
    ["a plain path", "/map", `${ORIGIN}/map`],
    ["the root", "/", `${ORIGIN}/`],
    ["a hash", "/map#top", `${ORIGIN}/map`],
    ["_rsc", "/map?_rsc=1x2y", `${ORIGIN}/map`],
    ["_rsc and a hash", "/map?_rsc=1x2y#a", `${ORIGIN}/map`],
    [
      "a real query kept (onboarding's chapter)",
      "/onboarding?chapter=2",
      `${ORIGIN}/onboarding?chapter=2`,
    ],
    [
      "a real query kept next to _rsc",
      "/onboarding?chapter=2&_rsc=zz",
      `${ORIGIN}/onboarding?chapter=2`,
    ],
  ])("%s", (_name, path, expected) => {
    expect(cacheKey(new URL(path, ORIGIN).href)).toBe(expected);
  });
});

describe("isSavable", () => {
  const stamp = stampOf(1);
  const html = doc(stamp);
  const get = { url: `${ORIGIN}/map`, method: "GET" };

  it("accepts a 200 same-origin HTML document with a stamp and returns the stamp", () => {
    expect(isSavable(get, response(html, "/map"), html, ORIGIN)).toEqual({
      ok: true,
      stamp,
    });
  });

  it("ignores the hash and _rsc of the request URL when comparing paths", () => {
    const req = { url: `${ORIGIN}/map?_rsc=1#x`, method: "GET" };
    expect(isSavable(req, response(html, "/map"), html, ORIGIN).ok).toBe(true);
  });

  it.each([
    ["a 302", { status: 302 }, html],
    ["an opaqueredirect", { status: 0, type: "opaqueredirect", url: "" }, ""],
    ["a redirected response", { redirected: true }, html],
    ["a 404", { status: 404 }, html],
    ["a 500", { status: 500 }, html],
    ["a 503", { status: 503 }, html],
    ["an opaque response", { type: "opaque", status: 0, url: "" }, ""],
    ["a cors response", { type: "cors" }, html],
    ["JSON", { contentType: "application/json" }, html],
    ["plain text", { contentType: "text/plain" }, html],
    ["no content type", { contentType: null }, html],
    [
      "another origin's response URL",
      { url: "https://other.example/map" },
      html,
    ],
    ["another path's response URL", { url: `${ORIGIN}/more` }, html],
    ["an empty response URL", { url: "" }, html],
    ["the Access login page (200, no stamp)", {}, ACCESS_LOGIN_HTML],
    [
      "a stamp on the body element",
      {},
      `<html><body data-gate-stamp="${stamp.raw}"></body></html>`,
    ],
    ["a malformed stamp", {}, '<html data-gate-stamp="nope">'],
  ])("rejects %s", (_name, init, body) => {
    const result = isSavable(get, response(body, "/map", init), body, ORIGIN);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).not.toBe("");
  });

  it.each(["POST", "PUT", "DELETE"])("rejects a %s request", (method) => {
    const result = isSavable(
      { url: `${ORIGIN}/map`, method },
      response(html, "/map"),
      html,
      ORIGIN,
    );
    expect(result.ok).toBe(false);
  });

  it("rejects a request for another origin", () => {
    const req = { url: "https://other.example/map", method: "GET" };
    const res = response(html, "/map", { url: "https://other.example/map" });
    expect(isSavable(req, res, html, ORIGIN).ok).toBe(false);
  });
});
