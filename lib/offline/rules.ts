import { parseStamp, type Stamp } from "./stamp";
import type { RequestClass, RequestLike, ResponseLike } from "./sw-types";

const ACTION_HEADER = "next-action";

function underPath(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

/**
 * Sorts a request into the five classes of ADR 0013. Everything the worker
 * does not own is `ignore`, which gets no `respondWith`.
 */
export function classify(req: RequestLike, origin: string): RequestClass {
  const url = new URL(req.url);
  if (url.origin !== origin) return "ignore";
  const path = url.pathname;

  if (
    underPath(path, "/api") ||
    underPath(path, "/cdn-cgi") ||
    path === "/sw.js" ||
    underPath(path, "/_next/image")
  ) {
    return "ignore";
  }

  // Before the RSC check: a missed action observation is a missed wipe.
  if (req.method === "POST") {
    if (req.headers.has(ACTION_HEADER)) return "action";
    return req.mode === "navigate" ? "post-navigate" : "ignore";
  }
  if (req.method !== "GET") return "ignore";

  if (req.headers.has("rsc") || url.searchParams.has("_rsc")) return "ignore";

  if (
    underPath(path, "/_next/static") ||
    path === "/icon.svg" ||
    underPath(path, "/icons") ||
    path === "/manifest.webmanifest"
  ) {
    return "static";
  }
  if (underPath(path, "/_next")) return "ignore";
  return req.mode === "navigate" ? "navigate" : "ignore";
}

/** Origin, path and search without `_rsc`, no hash. */
export function cacheKey(url: string): string {
  const parsed = new URL(url);
  if (parsed.searchParams.has("_rsc")) parsed.searchParams.delete("_rsc");
  return `${parsed.origin}${parsed.pathname}${parsed.search}`;
}

/**
 * Whether a document may be saved (ADR 0013, "Never saved"). Positive proof
 * only: the body must carry our gate stamp, so an Access login page, an edge
 * interstitial or an old image's page can never pass.
 */
export function isSavable(
  req: { url: string; method: string },
  res: ResponseLike,
  html: string,
  origin: string,
): { ok: true; stamp: Stamp } | { ok: false; reason: string } {
  if (req.method !== "GET") return { ok: false, reason: "not a GET" };
  const reqUrl = new URL(req.url);
  if (reqUrl.origin !== origin) {
    return { ok: false, reason: "request is cross-origin" };
  }
  if (res.status !== 200) return { ok: false, reason: "status is not 200" };
  if (res.type !== "basic")
    return { ok: false, reason: "response is not basic" };
  if (res.redirected) return { ok: false, reason: "response was redirected" };

  let resUrl: URL;
  try {
    resUrl = new URL(res.url);
  } catch {
    return { ok: false, reason: "response has no URL" };
  }
  if (resUrl.origin !== origin) {
    return { ok: false, reason: "response is cross-origin" };
  }
  if (resUrl.pathname !== reqUrl.pathname) {
    return { ok: false, reason: "response path differs from the request's" };
  }

  const type = res.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("text/html")) {
    return { ok: false, reason: "not text/html" };
  }

  const stamp = parseStamp(html);
  if (!stamp) return { ok: false, reason: "no gate stamp" };
  return { ok: true, stamp };
}
